// Adapted from trackboard-fe/modules/templates/lib/templates.ts. Brackets mark fields for the writer.
export const templates = [
  { id: "blank", title: "Untitled page", name: "Blank page", html: "<p></p>" },
  { id: "meeting", title: "Meeting notes", name: "Meeting notes", html: `
    <p><strong>Date:</strong> [date] · <strong>Attendees:</strong> [people]</p>
    <h2>Goal</h2><p>[The decision this meeting has to reach]</p>
    <h2>Agenda</h2><ol><li><p>[Topic 1]</p></li><li><p>[Topic 2]</p></li></ol>
    <h2>Notes</h2><p></p><h2>Decisions</h2><ul><li><p>[The decision and why]</p></li></ul>
    <h2>Follow-ups</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>[Task] · [owner] · [due date]</p></li></ul>` },
  { id: "prd", title: "Product spec", name: "Product spec (PRD)", html: `
    <div data-type="callout" data-tone="info"><p>Status: [Draft / In review / Approved] · Owner: [name]</p></div>
    <h2>Problem</h2><p>[Who has which problem, and how we know]</p>
    <h2>Goals and how we measure them</h2><ul><li><p>[A measure you can check after release]</p></li></ul>
    <h2>Out of scope</h2><ul><li><p>[What we are deliberately not doing]</p></li></ul>
    <h2>Requirements</h2><table><tbody><tr><th><p>Requirement</p></th><th><p>Priority</p></th><th><p>Notes</p></th></tr>
    <tr><td><p>[...]</p></td><td><p>[Must / Should]</p></td><td><p></p></td></tr></tbody></table>
    <h2>Open questions</h2><ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>[Question]</p></li></ul>` },
  { id: "sop", title: "Procedure", name: "Procedure (SOP)", html: `
    <p>[When to use this procedure and who runs it]</p><h2>Before you start</h2>
    <ul data-type="taskList"><li data-type="taskItem" data-checked="false"><p>[Access or tools you need]</p></li></ul>
    <h2>Steps</h2><ol><li><p>[First step]</p></li><li><p>[Next step]</p></li></ol>
    <details><summary>If something fails</summary><div data-type="detailsContent"><p>[Symptom, cause, and how to recover]</p></div></details>` },
]
