# Delete session

DSH normally offers only **Archive** in a workspace session's “…” menu. This plugin adds a separated **Delete session / 删除会话** row below the regular actions and above the archive section, for sessions you want gone from the list.

## What it does

Open the “…” menu on any session in the workspace sidebar and choose **删除会话 / Remove session**. The confirmation dialog shows both the session title and its full **Session ID** (selectable, monospace) so you can verify the exact target, and offers an optional checkbox.

### Default (unchecked) — non-physical removal

1. Clears the session's archived/pinned markers.
2. Detaches the session from every workspace's session list.
3. Refreshes the list so the row disappears.

This is fast: it only updates the durable workspace registry. **All stored data stays on disk**, so the session can still be found under `~/.dsh/sessions/...`.

### Checked — also delete from disk (physical deletion)

Ticking **“同时从磁盘物理删除 / Also delete from disk”** (unchecked by default) additionally erases the session's own on-disk data after the registry detach:

- every `<session-id>` directory under `~/.dsh/sessions/<project>/` for that session id (its JSONL log folder);
- its projection cache file under `~/.dsh/storages/session_projcache/sessions/<session-id>.json`.

Running work is stopped best-effort first (bounded waits, so the dialog cannot hang). Physical deletion is permanent and cannot be undone. It does not touch workspace project files or shared attachments that are not keyed by session id.

## Notes

- For a session that is currently open in a tab, switch to another session first; the plugin stops running work and removes the files, but a live in-memory Session may persist until DSH restarts.
- UI text is localized through the DSH locale service for the built-in languages (zh / en / ja / es / fr / de / ru / pt).