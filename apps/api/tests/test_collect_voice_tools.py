from datetime import date, timedelta

import pytest

from app.container import build_container
from app.features.collect.repository import CollectRepository
from app.features.collect.voice_tools import CollectVoiceTools


@pytest.fixture
def voice(repository):
    CollectRepository(repository.database_path).initialize_collect()
    container = build_container(repository, "test-secret")
    container.auth.initialize()
    user = container.auth.authenticate("dimas@novatech.demo", "operra-demo")
    return CollectVoiceTools(container, user, "INV-8821")


def verify(voice):
    voice.execute("verify", "verify_invoice_contact", {"company_name": "Atlas Studio", "po_number": "PO-2048"})


def draft(amount=10000):
    return {"amount_cents": amount, "promised_date": (date.today() + timedelta(days=7)).isoformat(), "note": "Customer proposed payment next week."}


def test_voice_proposal_needs_staff_confirmation_and_does_not_collect_money(voice):
    verify(voice)
    voice.execute("invoice", "get_invoice", {})
    proposal = voice.execute("draft", "propose_payment_promise", draft())
    repo = CollectRepository(voice.container.repository.database_path)
    assert repo.actions("nova-tech", "INV-8821") == []
    assert repo.get_invoice("nova-tech", "INV-8821")["status"] == "overdue"
    saved = voice.confirm(voice.user, proposal["proposal_id"])
    assert voice.confirm(voice.user, proposal["proposal_id"]) == saved
    assert len(repo.actions("nova-tech", "INV-8821")) == 1
    assert repo.get_invoice("nova-tech", "INV-8821")["status"] == "promised"
    assert repo.get_invoice("nova-tech", "INV-8821")["amount_cents"] == 1480000


def test_unverified_and_cross_invoice_access_is_rejected_and_audited(voice):
    with pytest.raises(ValueError):
        voice.execute("early", "get_invoice", {})
    with pytest.raises(ValueError):
        voice.execute("wrong", "verify_invoice_contact", {"company_name": "Atlas Studio", "po_number": "WRONG"})
    verify(voice)
    with pytest.raises(ValueError):
        voice.execute("scope", "get_invoice", {"invoice_id": "INV-8822"})
    records = voice.container.repository.list_tool_executions(voice.session_id)
    assert sum(record.status == "failed" for record in records) == 3
    assert all(record.agent_id == "collect" for record in records)


def test_replaced_proposal_and_model_confirmation_are_rejected(voice):
    verify(voice)
    old = voice.execute("old", "propose_payment_promise", draft())
    latest = voice.execute("latest", "propose_payment_promise", draft(20000))
    with pytest.raises(ValueError):
        voice.confirm(voice.user, old["proposal_id"])
    with pytest.raises(ValueError):
        voice.execute("bypass", "record_payment_promise", draft())
    assert voice.confirm(voice.user, latest["proposal_id"])["result"]["payload"]["amount_cents"] == 20000


def test_only_finance_owner_can_confirm(voice):
    care = voice.container.auth.authenticate("raka@novatech.demo", "operra-demo")
    with pytest.raises(PermissionError):
        CollectVoiceTools(voice.container, care, "INV-8821")
    verify(voice)
    proposal = voice.execute("draft", "propose_payment_promise", draft())
    other_company = voice.user.model_copy(update={"company_id": "other"})
    with pytest.raises(PermissionError):
        voice.confirm(other_company, proposal["proposal_id"])


@pytest.mark.parametrize("changes", [{"amount_cents": 99999999}, {"amount_cents": -1}, {"promised_date": "2000-01-01"}, {"amount_cents": 1.5}])
def test_invalid_promises_do_not_create_a_proposal(voice, changes):
    verify(voice)
    with pytest.raises(ValueError):
        voice.execute("bad", "propose_payment_promise", {**draft(), **changes})
    assert voice.pending is None


def test_duplicate_tool_call_does_not_replace_confirmation_id(voice):
    verify(voice)
    args = draft()
    first = voice.execute("draft", "propose_payment_promise", args)
    assert voice.execute("draft", "propose_payment_promise", args) == first
    with pytest.raises(ValueError):
        voice.execute("draft", "propose_payment_promise", draft(20000))


@pytest.mark.parametrize("changes", [{"amount_cents": -1}, {"promised_date": "2000-01-01"}, {"extra": "invalid"}])
def test_invalid_revision_withdraws_previous_agreement(voice, changes):
    verify(voice)
    old = voice.execute("old", "propose_payment_promise", draft())
    with pytest.raises(ValueError):
        voice.execute("revision", "propose_payment_promise", {**draft(), **changes})
    assert voice.pending is None
    with pytest.raises(ValueError):
        voice.confirm(voice.user, old["proposal_id"])
    with pytest.raises(ValueError, match="withdrawn or replaced"):
        voice.execute("old", "propose_payment_promise", draft())
    assert any(record.status == "failed" for record in voice.container.repository.list_tool_executions(voice.session_id))
    fresh = voice.execute("corrected", "propose_payment_promise", draft(20000))
    assert voice.confirm(voice.user, fresh["proposal_id"])["result"]["payload"]["amount_cents"] == 20000


def test_discarded_proposal_cannot_be_revived_by_tool_replay(voice):
    verify(voice)
    voice.execute("draft", "propose_payment_promise", draft())
    voice.execute("withdraw", "discard_payment_proposal", {})
    with pytest.raises(ValueError, match="withdrawn or replaced"):
        voice.execute("draft", "propose_payment_promise", draft())
    assert voice.pending is None
