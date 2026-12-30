---
name: write-script
description: This skill should be used when the user wants a script, hook, shot list or caption for a video - "write the script", "script this idea", "give me hooks", "make me a shot list", "what do I say", "let's brainstorm this video".
---

# Write a script

1. Read `Videos/content/plan.md`, the format's `format.md`, and the voice source that `plan.md` names. Read the story or note behind the idea in full.
2. **Check there's a real example.** A script needs one specific thing that happened to the user. If the source has none, ask for it in one question. Never invent a story, number, quote or result.
3. Offer three hooks that differ in kind (a claim, a result, a question), and say which you'd use.
4. Fill the format's beats. Count about 2.5 spoken words a second and cut until it fits; the last beat is usually where it runs over.
5. Read it aloud in your head. Short sentences, one idea each, words the user says. No greeting and no "in this video".
6. Save it as `Videos/content/scripts/<id>.md`:

   ```
   # V003: Title
   Format, length, kind, source of the story

   ## Script
   | Time | On screen | Said | Text on screen |

   ## Film
   - [ ] What, where, how it's framed → folder in 01_raw

   ## Caption
   ## Cover
   ## Check before posting
   Any number, name or claim to confirm
   ```

7. Check it: the hook works with the sound off; it would be worth sending to one particular person; text is readable on a phone; every claim has a source; nothing private is shown.
8. Show it and stop. On their yes, `content.py VIDEOS move ID film --approved "their words"`.

When they rewrite a line, keep theirs. If the change would apply to every script, note it where `plan.md` says voice changes go.
