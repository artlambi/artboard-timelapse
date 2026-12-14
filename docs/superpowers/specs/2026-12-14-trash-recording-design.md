# Trash Recording

**Why:** a false start (a stray recording, or one that went wrong like "recording copy 2") can only be ended with Finish, which makes a video nobody wants, and then the folder has to be deleted by hand.

**What:** a **Trash Recording…** item at the bottom of the recording light's menu, after a separator.

- It asks first: *Move this recording to the Trash?* with *“Name” and its N snapshots go to the Trash. No video is made.* Buttons: **Move to Trash** (destructive) and **Cancel**.
- On confirm: the recording stops without a last snapshot and without a video, the indicator closes, and the recording's folder (the one holding Frames) moves to the macOS Trash, so it can be put back.
- Afterwards the document stays quiet, like *Not now*, in Ask and Automatic mode: no prompt, no automatic start. **Start Recording** in the Plugins menu still works. (Decided by the user: option A.)
- If the folder can't be moved to the Trash, the recording is still stopped, and an alert says where the folder is.

**Approaches considered:** A, stay quiet (chosen): in Automatic mode a new recording would otherwise start on the very next edit and undo the trash. B, start fresh on the next edit: suits a "redo from scratch" habit, but surprising right after throwing a recording away.

**Not in scope:** a Trash command in the Plugins menu; trashing finished recordings.

## Plan (small change, built in this session)
1. `native-ui.js`: `menuModel` adds the separator and `{title:'Trash Recording…',action:'trash'}`; the menu runs `onTrash`; `confirmTrash({name,count})` alert. Test: the menu's actions include `['Trash Recording…','trash']` last.
2. `sketch-adapter.js`: `trashFolder(folder)` via `NSFileManager trashItemAtURL_resultingItemURL_error`, throwing if it fails.
3. `commands.js`: the indicator's `onTrash` queues `'trash'`; the run loop asks `ui.confirmTrash`, and on yes stops the recorder (`finish({sample:false})`), closes the indicator, calls `adapter.trashFolder(recordingFolder(session))`, records a dismissal for the document (so it stays quiet), clears `lastSession` if it pointed there, and shows *Recording moved to the Trash.* Tests: Cancel leaves it recording; confirm makes no video, trashes the recording folder, and a later edit in Automatic mode doesn't start a recording; a failed trash reports where the folder is.
4. Usage guide: mention the menu item.
