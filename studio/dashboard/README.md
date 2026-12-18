# Studio dashboard (optional)

Static page; reads `data.json` built from real repo files (registry, templates, reports, skills, agents, asset catalog).
Nothing in the studio depends on it, and it calls no AI APIs.

```bash
node studio/dashboard/build-data.mjs
cd studio && python3 -m http.server 4180   # open http://localhost:4180/dashboard/
```
