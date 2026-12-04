# Solution — Design the TravelBuddy API Contract

`main.py` is unchanged from the listening lab (`/health` + `uvicorn.run`).

In `openapi.yaml`, only **values** change — every key was already in the template:

- `type: string` for id, name, and path params
- Create: `required: [name]`, **"201"**, header **Location**, **"422"**
- List / get / rename success: **"200"**
- Missing trip: **"404"**

See `travelbuddy/openapi.yaml` in this solution folder.
