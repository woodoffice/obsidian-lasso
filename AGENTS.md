# Tempo contributor notes

- Use the public Obsidian Bases and workspace APIs. Keep date and layout logic independent of Obsidian. Resolve note identity through the Base result or workspace.
- Keep timelines read-only and local. Use the disposable fixture for testing. Use Atlas as a read-only reference unless a specific Atlas edit is requested.
- Keep styles scoped below `.chrono` and use Obsidian theme variables. Check narrow Live Preview and full-width Bases.
- Run `npm run verify`. For runtime work, run `npm run fixture` and record what was checked in Obsidian itself. Update the architecture notes with any version or API assumptions.
