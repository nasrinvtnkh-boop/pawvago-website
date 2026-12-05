# PawVago Facebook posts

Each `.md` file in `posts/` is one Facebook post (English, French, Spanish), two per day at 12:30 and 19:00 Paris time.

## How approval works
1. Every week a pull request named **"Facebook posts: week of …"** adds next week's 14 posts.
2. Read them in the pull request. To change a post, edit its file in the pull request. To drop one, delete its file.
3. **Merging the pull request = approval.** The workflow `Schedule approved Facebook posts` then sends the posts to the PawVago Facebook Page as *scheduled* posts. You can still see, edit or delete them in Meta Business Suite → Planner.

Nothing is posted before you merge.

## Post format
```
---
publish_at: 2026-12-07T12:30:00+01:00
link: https://pawvago.com
---
Post text
```

## One-time setup
Add two repository secrets (Settings → Secrets and variables → Actions):
- `FB_PAGE_ID`: the numeric ID of the PawVago Facebook Page.
- `FB_PAGE_TOKEN`: a long-lived Page access token with `pages_manage_posts` and `pages_read_engagement`.

Without them the workflow only does a dry run. After adding them, run the workflow once by hand (Actions → Schedule approved Facebook posts → Run workflow) to schedule posts that were already merged.

`scheduled.json` is written by the workflow and records which posts Facebook has accepted. Don't edit it by hand.
