# Demo walkthrough

Open the [hosted demo](https://afterbatch.vercel.app) or run AfterBatch locally using the instructions below. Use fictional information only. Full hosted walkthrough verification is pending.

## Run locally

Use Node.js 22.13 or later and npm. Development was tested on Windows with Node 26.15. Start from the repository root. A normal first dependency install needs registry access. Local startup needs no credentials or cloud services.

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open http://127.0.0.1:5173. Allow a few seconds for the initial database startup. Local data stays in the ignored `.data/` directory. Run one development server per database directory. The production preview uses its own `.cache/preview-db/` database. Keep local servers on loopback.

## Try the society handover

Use fictional text only. Open the demo role menu beside the portrait and choose **Fresh demo** to start an independent society in the current tab. Returning to an older print-only demo preserves it. Choose a fresh demo for the new examples. Allow pop-ups for the incoming tab.

1. Start as Mira. On **Handover**, choose **Preview graduation** or the illustration between Mira and Dev. In a new society, Dev retains 6 of 8 required resource links. Two tasks are blocked and one is ready. This read-only check counts each responsibility’s dependencies, including the currently approved print edition, its proof and its brief. A record used twice counts once for each task.
2. Select **Sponsor follow-up**, then **Open incoming tab** in the sidebar or **Open Dev’s tab** on a phone. Dev sees a private slot without its contents. On a phone, use **Back to handover** between tasks.
3. Mira chooses **Share club copy** and confirms. Dev can now open the delivery instructions. Switch tabs to refresh or reload. Sharing only clears a blocker.
4. As Dev, read the required records, select them, write a short next step and accept responsibility. The result is **Accepted**, a personal commitment. Check **Activity** for actor, task and time.
5. Open **Workshop venue booking**. Read the room booking procedure. Try the wrong lead time, then choose Faculty coordinator and 7 days. A correct answer produces a downloadable draft marked **Rehearsed**. No booking is sent. The server checks the current procedure, including Mira’s edits to the route or lead time.
6. As Mira, find **Sponsor commitments** in **Vault**. Edit the contents and save. Return to Dev. Sponsor follow-up needs review while the venue rehearsal stays current. Open evidence history to see the earlier revisions.
7. Try your own task. Create a club text record in **Vault**, then choose **Handover → New task**. Enter a title, Dev’s role and instructions, select at least one record and save. Reload, open the incoming tab and accept a note. Private records need a club copy first. Sharing replaces the chosen dependency across all its linked responsibilities while keeping the original private.

## Reprint Monsoon Press Fest

Open the print task from Handover.

1. Start as Mira, the outgoing demo lead. Open **Printer brief** to see 120 copies and the fictional vendor. Inspect the signed proof for v2. **Preview graduation** shows what Dev will retain without changing any grant.
2. From the preview choose **Open incoming tab**. Allow the pop-up. Dev can inspect the club posters and approval but cannot open the brief. Keep both tabs open.
3. In Mira’s tab select **Share with design leads** and confirm. The private original remains available only to Mira. The shared copy belongs to the club. The task still needs a rehearsal.
4. Return to Dev’s tab. Switching focus refreshes access. Reload if needed. Open the brief and approval. Try **Select v3** and **Create print pack**. The approval mismatch prevents export. Select v2 instead and create the pack.
5. Inspect the ZIP. It contains one original PNG, the current club brief and its matching approval text. **History** shows the run time, actor, revision and SHA-256 checksums. No print order is sent.
6. In Mira’s tab use **Change approval** and approve v3. Dev must rehearse again. The old run stays in history. A refreshed Dev tab can create the v3 pack.
7. **Edit or duplicate task → Duplicate task** creates an independent job with its own name, successor title, note, private brief and approval. Use the three-dot menu to update the note, role or brief. Use fictional details only. A changed brief or role requires sharing again. **Fresh demo** starts a separate workspace in the current tab.
