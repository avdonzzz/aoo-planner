# Free hosting on GitHub Pages

The `docs/` folder is a version of the planner that needs no server. GitHub Pages serves it for free from this repository.

## How it works
- The plan is one encrypted file, `docs/plan.enc.json`. The alliance PIN unlocks it in the member's browser (AES-GCM, key from PBKDF2-SHA256 with 600,000 rounds). The PIN is never sent anywhere.
- Members open the page, type the 6-digit PIN, and see the plan, the map and their own five marches. "Remember on this device" skips the PIN next time.
- Admins also give a GitHub token. Publish encrypts the plan with the PIN and saves the file to this repository through the GitHub API. Without a token that can write to the repository, nobody can change the plan.
- Admins edit on their own device and press **Publish** when ready. Unpublished changes stay on that device, even after a reload. If two admins publish from the same starting point, the second one is asked which plan to keep.
- Members' pages check for a new plan every minute. After a publish, GitHub Pages takes about 1 to 10 minutes to serve the new file.

## Limits you accepted (owner decision 2026-12-15)
- The repository must be public on a free GitHub account, so the code and the encrypted plan file are public.
- A 6-digit PIN has 1 million possibilities. Someone who downloads the file can try them all offline. Expect a determined outsider to be able to read the plan. Change the PIN after each AOO (Change PIN on the page).
- The test file `tests/fixtures/AOO_Team_Planner.xlsx` contains alliance in-game names.

## One-time setup (owner)
1. Make the repository public: Settings > General > Danger Zone > Change visibility.
2. Turn on Pages: Settings > Pages > Build and deployment > Source: **Deploy from a branch**, Branch: **main**, folder **/docs**, Save. After a minute the page is at `https://avdonzzz.github.io/aoo-planner/`.
3. Make your admin token: GitHub > Settings > Developer settings > Personal access tokens > **Fine-grained tokens** > Generate new token.
   - Repository access: **Only select repositories** > aoo-planner.
   - Permissions > Repository permissions > **Contents: Read and write**.
   - Expiration: 90 days is a good default. Copy the token (it starts with `github_pat_`).
4. Open the page, open **Admin**, choose the alliance PIN (6 digits, not 111111 or 123456) and paste the token. Import the Excel roster, then press **Publish**.
5. Share the page link and the PIN in alliance chat.

## More admins
Add them as collaborators (Settings > Collaborators > Add people). A fine-grained token only works on repositories its owner owns, so another admin makes a **classic** token instead: Developer settings > Personal access tokens > Tokens (classic) > scope **public_repo**. That token can write to all of their public repositories, so they should give it a short expiry. They also need the current PIN.

## Removing an admin
Remove them from Settings > Collaborators, then change the PIN.

## If a PIN leaks
Press **Change PIN** and share the new one. Old copies of the plan file stay in the repository history, readable with the old PIN.
