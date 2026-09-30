"""Exercise real local API against the video-only synthetic database; export no tokens."""
import json
from datetime import date, timedelta
from pathlib import Path
from uuid import uuid4
import httpx

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "workflow-evidence.json"

def main():
    if OUT.exists():
        print("Evidence already saved; refusing to repeat mutations.")
        return
    evidence = {"mode":"synthetic demo", "transport":"real local HTTP API", "checks":[]}
    with httpx.Client(base_url="http://127.0.0.1:8004", timeout=65) as api:
        def call(method, path, **kw):
            response = api.request(method, path, **kw)
            response.raise_for_status()
            return response.json()
        def login(email):
            call("POST", "/v1/auth/login", json={"email":email,"password":"operra-demo"})
        login("dimas@novatech.demo")
        base = "/v1/collect/invoices/INV-8821"
        evidence["invoiceBefore"] = call("GET", base)
        grant = call("POST", base + "/portal-access")
        headers = {"Authorization":"Bearer " + grant["access_token"]}
        body = {"request_id":str(uuid4()),"kind":"promise","amount_cents":100000,
                "promised_date":(date.today()+timedelta(days=7)).isoformat(),
                "note":"We can pay USD 1,000 next Wednesday. Please confirm this payment plan."}
        evidence["customerRequest"] = call("POST", "/v1/public/collect/requests", headers=headers, json=body)
        evidence["staffQueue"] = call("GET", base + "/customer-requests")
        evidence["review"] = call("POST", base + "/customer-requests/"+body["request_id"]+"/resolve",
            json={"request_id":str(uuid4()),"decision":"accepted","confirmation":True,
                  "note":"Accepted. We have recorded your USD 1,000 commitment and will follow up after the agreed date."})
        evidence["customerOutcome"] = call("GET", "/v1/public/collect/invoice", headers=headers)
        evidence["invoiceAfter"] = call("GET", base)
        assert evidence["customerRequest"]["status"] == "pending"
        assert evidence["customerOutcome"]["requests"][0]["status"] == "accepted"
        assert evidence["invoiceBefore"]["invoice"]["amount_cents"] == evidence["invoiceAfter"]["invoice"]["amount_cents"]
        evidence["checks"].append("Customer promise -> staff acceptance -> customer-visible outcome; outstanding amount unchanged")
        login("arman@novatech.demo")
        lead = "/v1/sales/leads/LEAD-301"
        evidence["leadBefore"] = call("GET", lead)
        fields = {"pain_point":"Manual lead follow-up is too slow","company_size":50,"monthly_volume":200,
            "budget_signal":"allocated","decision_role":"decision_maker","timeline":"this_month",
            "buying_intent":"evaluating","evidence_note":"Lead confirmed budget and timing"}
        call("POST", lead+"/discovery", json={"request_id":str(uuid4()),"expected_revision":0,"confirmed":True,"discovery":fields})
        evidence["leadDiscovery"] = call("GET", lead)
        call("POST", lead+"/followups", json={"request_id":str(uuid4()),"expected_revision":1,"confirmed":True,
            "due_date":(date.today()+timedelta(days=1)).isoformat(),"note":"Offer a product demo focused on lead follow-up."})
        evidence["leadAfter"] = call("GET", lead)
        assert evidence["leadAfter"]["lead"]["status"] == "followup_requested"
        evidence["checks"].append("Reviewed Sales discovery -> internal follow-up task recorded")
        login("raka@novatech.demo")
        evidence["careDashboard"] = call("GET", "/v1/care/dashboard")
        assert api.get("/v1/collect/invoices").status_code == 403
        evidence["checks"].append("Care staff denied Finance access")
        # Public guide is separate from business tools. Only the public product question is sent.
        evidence["guide"] = call("POST", "/v1/public/demo/ask", json={"text":"How does Operra help with invoice follow-ups?","history":[]})
    OUT.parent.mkdir(exist_ok=True,parents=True)
    OUT.write_text(json.dumps(evidence,indent=2),encoding="utf-8")
    print("Verified: " + "; ".join(evidence["checks"]))

if __name__ == "__main__":
    main()
