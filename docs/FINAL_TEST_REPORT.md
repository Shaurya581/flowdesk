# FlowDesk final test report

Tested on 19 December 2026, 00:57 to 01:17 IST, on the [live site](https://flowdesk-indol-omega.vercel.app/login) with three real test accounts: Creator A, Creator B and a Reviewer.

## Result

The full request workflow works on the live site for all three roles. Of 64 live tests, **63 passed and 1 could not be tested**. No test is still failing.

- Two tests failed at first: dates were one day behind after midnight in India, and the browser tab had no icon. Both are **fixed, live and retested**.
- AI-assisted entry could not be tested because the live site has no AI provider configured.

| What was asked for                                | Result                         |
| ------------------------------------------------- | ------------------------------ |
| Login and logout                                  | **PASS**                       |
| Creating, editing, saving and submitting requests | **PASS**                       |
| Drafts persist after a refresh                    | **PASS**                       |
| Creators can't see each other's data              | **PASS**                       |
| Reviewer pending queue                            | **PASS**                       |
| Approving and rejecting with comments             | **PASS**                       |
| Status updates and review history                 | **PASS**                       |
| Protected routes and unauthorized access          | **PASS**                       |
| AI-assisted extraction                            | **NOT TESTED**, not configured |

## How each test was run

| Label            | Meaning                                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------- |
| Live UI          | Chrome clicking and typing on the real site, signed in with a real test account                   |
| Live API         | Requests sent to the real site from a signed-in browser                                           |
| Live database    | Queries sent straight to the real Supabase project as a signed-in test account, bypassing the app |
| Live, signed out | Requests to the real site without an account                                                      |

Simulated and local tests are listed separately under [Build and automated tests](#build-and-automated-tests). They are not counted in the live results.

The workflow tests ran before the two fixes went live. The fixes change only how dates are shown and the tab icon. After they went live, these checks ran again: signing in and out as Creator A and the Reviewer, dates on the main pages, and every signed-out check.

## Live test results

### Sign-in and access

| Test                                                                                      | Result   | How              | Note                                             |
| ----------------------------------------------------------------------------------------- | -------- | ---------------- | ------------------------------------------------ |
| A wrong password is refused with a clear message                                          | **PASS** | Live UI          |                                                  |
| Signed-out visitors are sent to sign-in from every workspace page                         | **PASS** | Live UI          | 4 pages                                          |
| Creator A can sign in and gets the Creator workspace                                      | **PASS** | Live UI          |                                                  |
| Creator B can sign in and gets the Creator workspace                                      | **PASS** | Live UI          |                                                  |
| Reviewer can sign in and gets the Reviewer workspace                                      | **PASS** | Live UI          |                                                  |
| A signed-in user who opens the sign-in page goes to the workspace                         | **PASS** | Live UI          |                                                  |
| Each role sees only its own menu                                                          | **PASS** | Live UI          |                                                  |
| Pages for the other role are blocked when opened by address                               | **PASS** | Live UI          |                                                  |
| Creator A can sign out                                                                    | **PASS** | Live UI          |                                                  |
| After sign-out, Back shows no workspace data and the API refuses access                   | **PASS** | Live UI          | API answered 401                                 |
| After sign-out, the workspace asks for sign-in again                                      | **PASS** | Live UI          |                                                  |
| No browser errors or server errors during the whole run                                   | **PASS** | Live UI          |                                                  |
| Creator B can sign out                                                                    | **PASS** | Live UI          |                                                  |
| Reviewer can sign out                                                                     | **PASS** | Live UI          |                                                  |
| The sign-in and registration pages load, and the site uses HTTPS only                     | **PASS** | Live, signed out |                                                  |
| The home page and workspace redirect signed-out visitors, and an unknown page shows a 404 | **PASS** | Live, signed out |                                                  |
| An invalid confirmation link returns to sign-in with an explanation                       | **PASS** | Live, signed out |                                                  |
| All nine API endpoints refuse signed-out requests                                         | **PASS** | Live, signed out | 401 for all 9                                    |
| Requests sent from another website are refused                                            | **PASS** | Live, signed out | 403                                              |
| No server-only setting names appear in the page's scripts                                 | **PASS** | Live, signed out |                                                  |
| The browser tab shows an icon                                                             | **PASS** | Live, signed out | Failed at first, passed after the fix. See bug 2 |

### Creating requests

| Test                                                                 | Result   | How           | Note |
| -------------------------------------------------------------------- | -------- | ------------- | ---- |
| An empty form shows field errors and saves nothing                   | **PASS** | Live UI       |      |
| Creator A can create a request, which starts as a Draft              | **PASS** | Live UI       |      |
| A draft offers Edit, Submit and Cancel                               | **PASS** | Live UI       |      |
| A draft is unchanged after a page refresh                            | **PASS** | Live UI       |      |
| Discarding an edit keeps the saved version                           | **PASS** | Live UI       |      |
| Edits are saved and survive a refresh                                | **PASS** | Live UI       |      |
| The draft is still there after signing out and in again              | **PASS** | Live UI       |      |
| The database holds exactly what Creator A saved                      | **PASS** | Live database |      |
| Creator A can submit a draft, and it stays Submitted after a refresh | **PASS** | Live UI       |      |
| Text containing HTML is shown as typed, not run                      | **PASS** | Live UI       |      |

### Data isolation

| Test                                                                                              | Result   | How           | Note                   |
| ------------------------------------------------------------------------------------------------- | -------- | ------------- | ---------------------- |
| Creator B can't open Creator A's draft by its address                                             | **PASS** | Live UI       |                        |
| Creator B's list doesn't show Creator A's request                                                 | **PASS** | Live UI       |                        |
| The Reviewer can't open a draft that hasn't been submitted                                        | **PASS** | Live UI       |                        |
| The API refuses Creator B and the Reviewer on that draft (read, edit, submit, cancel, approve)    | **PASS** | Live API      | 404 for all 6 attempts |
| Creators can't approve, and the Reviewer can't create, edit, submit, cancel or use assisted entry | **PASS** | Live API      | 403 for all 7 attempts |
| Asking the database directly, Creator B and the Reviewer still can't read the draft               | **PASS** | Live database |                        |
| Direct database writes are refused, including changing your own role                              | **PASS** | Live database | 6 attempts refused     |
| Database functions refuse other people's requests and other roles' actions                        | **PASS** | Live database | 5 attempts refused     |
| Creator B still can't see the requests after the decisions                                        | **PASS** | Live API      |                        |
| The Reviewer's records hold only requests they decided; Creator B has none                        | **PASS** | Live database |                        |

### Workflow rules

| Test                                                                                             | Result   | How      | Note                    |
| ------------------------------------------------------------------------------------------------ | -------- | -------- | ----------------------- |
| A submitted request can't be edited or submitted again                                           | **PASS** | Live API | 409 both times          |
| Approved and rejected requests are final                                                         | **PASS** | Live API | 409 for all 5 attempts  |
| Creator A can cancel a submitted request, and it's final                                         | **PASS** | Live UI  |                         |
| A Reviewer with that request still open can't approve it, and is told why                        | **PASS** | Live UI  |                         |
| A draft can be cancelled, and of two simultaneous cancels only one succeeds                      | **PASS** | Live API | 200 and 409             |
| The API rejects invalid input, and extra fields such as status or owner, without saving anything | **PASS** | Live API | 11 bad requests refused |

### Reviewing

| Test                                                                   | Result   | How     | Note |
| ---------------------------------------------------------------------- | -------- | ------- | ---- |
| The Reviewer dashboard counts match the database                       | **PASS** | Live UI |      |
| Submitted requests appear in the pending queue with the creator's name | **PASS** | Live UI |      |
| The Reviewer sees the full request and only Approve and Reject         | **PASS** | Live UI |      |
| The Reviewer can approve with a comment, and it survives a refresh     | **PASS** | Live UI |      |
| The Reviewer can reject with a comment, and it survives a refresh      | **PASS** | Live UI |      |
| Decided requests leave the pending queue                               | **PASS** | Live UI |      |
| Review history lists both decisions with the right status              | **PASS** | Live UI |      |
| The Approved and Rejected lists each show the right request            | **PASS** | Live UI |      |

### Tracking

| Test                                                                                                     | Result   | How           | Note                                             |
| -------------------------------------------------------------------------------------------------------- | -------- | ------------- | ------------------------------------------------ |
| Creator A sees both decisions and the Reviewer's comments, with no further actions                       | **PASS** | Live UI       |                                                  |
| Creator A's dashboard counts match the database                                                          | **PASS** | Live UI       |                                                  |
| Search ignores case, treats symbols literally, and works with filters and status lists                   | **PASS** | Live UI       |                                                  |
| Final records are right: 1 approved, 1 rejected, 2 cancelled, and exactly 2 review records with comments | **PASS** | Live database |                                                  |
| Dates match the reader's own time zone                                                                   | **PASS** | Live UI       | Failed at first, passed after the fix. See bug 1 |

### Mobile

| Test                                                                   | Result   | How     | Note |
| ---------------------------------------------------------------------- | -------- | ------- | ---- |
| At phone size the pages fit the screen and the menu works (Creator)    | **PASS** | Live UI |      |
| At phone size the Reviewer can open a request and reach both decisions | **PASS** | Live UI |      |

### AI-assisted entry

| Test                                                             | Result         | How     | Note                         |
| ---------------------------------------------------------------- | -------------- | ------- | ---------------------------- |
| A description is turned into valid form fields                   | **NOT TESTED** | Live UI | No AI provider is configured |
| When it can't help, it says so, keeps the text and saves nothing | **PASS**       | Live UI |                              |

## Bugs found and fixes

| #   | Bug                                                     | Cause                                   | Fix                                                                                                                | Status                |
| --- | ------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | --------------------- |
| 1   | From 00:00 to 05:30 IST, dates showed the previous day. | The server formatted every date in UTC. | The browser now shows each date in the reader's own time zone. See [local-date.tsx](../components/local-date.tsx). | **Live and retested** |
| 2   | The browser tab had no icon (404).                      | The project had no icon file.           | Added [icon.svg](../app/icon.svg).                                                                                 | **Live and retested** |

Bug 1 was retested on the live site: all 40 page loads in the India time zone ended on the correct date. Before release, a local copy using the real database was also correct in UTC and Los Angeles time. The server's UTC date can appear for a fraction of a second while a page loads.

Neither fix touches the database, sign-in, API or security rules.

## Speed

The demo recording showed that the live site was slow. The server code ran in Washington DC while the database is in Singapore, so every database call made a long round trip. [vercel.json](../vercel.json) now runs the server code in Singapore too.

Typical times on the live site, measured from one computer in India as a signed-in Creator just before and after the change:

| Action                             | Before | After |
| ---------------------------------- | ------ | ----- |
| Sign in, until the dashboard shows | 6.2 s  | 1.2 s |
| Open the request list              | 3.2 s  | 0.8 s |
| Open one request                   | 3.3 s  | 0.6 s |
| Fetch requests from the API        | 3.6 s  | 0.5 s |

Each figure is the median of three sign-ins or nine page opens or API calls. Saving, submitting and deciding weren't timed again, because that would add more test data. After the change, all 11 signed-out checks passed again and no browser or server errors appeared.

## Build and automated tests

Run on the same code that is now live.

| Check                                                                                                 | Kind          | Result             |
| ----------------------------------------------------------------------------------------------------- | ------------- | ------------------ |
| Production build                                                                                      | Local         | **PASS**           |
| Typecheck                                                                                             | Local         | **PASS**           |
| Automated tests, including access rules and simultaneous decisions on a temporary PostgreSQL database | Local         | **PASS**, 16 of 16 |
| Browser walkthrough against a stand-in for Supabase and the AI provider                               | **Simulated** | **PASS**, 49 of 49 |

The simulated walkthrough also covers cases that weren't tried on the live site: filling the form from an AI suggestion, the registration success screen, server errors and slow connections. Those passes don't prove the real email or AI services work.

## AI feature status

**Not configured on the live site.** The site answered with a 503 error, which the app returns only when `LLM_API_KEY` or `LLM_MODEL` is missing.

- **Tested live:** the form says assisted entry is unavailable, keeps the typed text and can still be filled in by hand.
- **Not tested:** suggestions from a real AI provider, and the limit of 10 uses an hour on the live site.

To turn it on, add both settings in Vercel and redeploy. The [README](../README.md#2-configure-the-environment) lists the provider requirements.

## Not tested

| Item                                                       | Result         | Why                                                               |
| ---------------------------------------------------------- | -------------- | ----------------------------------------------------------------- |
| Registration and the confirmation email                    | **NOT TESTED** | Needs a new account and a mailbox.                                |
| Staying signed in after the session needs refreshing       | **NOT TESTED** | Needs a session more than an hour old.                            |
| Two Reviewers deciding at the same moment on the live site | **NOT TESTED** | There is one Reviewer account. The local database tests cover it. |
| Safari, Firefox and real phones                            | **NOT TESTED** | All browser tests used Chrome. Mobile used a phone-sized window.  |
| Heavy traffic                                              | **NOT TESTED** | Not suitable for the live site.                                   |

## Remaining limitations

- There is no password reset page.
- FlowDesk doesn't notify people when a request is submitted or decided.
- Supabase's built-in email reaches only project team members. Other people need [custom SMTP](../README.md#3-configure-email-authentication) to receive a confirmation link.
- The app uses a dark theme. Section 10 of the [brief](../prd) specifies a light palette.

## Screenshots

All 11 are from the live site, taken during this test. Names and initials are covered. They were taken before the date fix, so they show 18 December instead of 19.

| Screen                           | File                                                               |
| -------------------------------- | ------------------------------------------------------------------ |
| Login page                       | [01-sign-in.png](screenshots/01-sign-in.png)                       |
| Creator dashboard                | [02-creator-dashboard.png](screenshots/02-creator-dashboard.png)   |
| Create request form              | [03-create-request.png](screenshots/03-create-request.png)         |
| Request details, ready to submit | [04-submit-request.png](screenshots/04-submit-request.png)         |
| Request details and status       | [05-request-status.png](screenshots/05-request-status.png)         |
| Reviewer dashboard               | [06-reviewer-dashboard.png](screenshots/06-reviewer-dashboard.png) |
| Approval                         | [07-approve-request.png](screenshots/07-approve-request.png)       |
| Rejection                        | [08-reject-request.png](screenshots/08-reject-request.png)         |
| Review history                   | [09-review-history.png](screenshots/09-review-history.png)         |
| Mobile, Creator dashboard        | [10-mobile-dashboard.png](screenshots/10-mobile-dashboard.png)     |
| Mobile, Reviewer decision        | [11-mobile-review.png](screenshots/11-mobile-review.png)           |

## Test data left on the live site

Testing and the demo recording created six requests under Creator A, each marked "(Test request, safe to ignore.)", and four review records:

| Request                                            | Status    |
| -------------------------------------------------- | --------- |
| Replacement laptops for the support team (5 units) | Approved  |
| Annual design software licences                    | Rejected  |
| Meeting room display repair                        | Cancelled |
| Ergonomic chairs for the support team              | Cancelled |
| Standing desks for the design team (demo)          | Approved  |
| Second monitor for the finance desk (demo)         | Rejected  |

The app has no delete feature by design, so they are still there. A project administrator can remove them in Supabase.
