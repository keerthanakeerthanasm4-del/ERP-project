# Tech Lead frontend integration

The Profile and Task Studio screens contain no sample users, projects, or tasks.
The `?preview=1` route opens an empty layout. Profile edits in that layout stay
in memory and are discarded when you leave it. Task assignment requires real
project and Team Lead IDs from the API.

## Where to connect the backend

Edit `techLeadApi.js` to adjust endpoint paths, request bodies, and response
mappings to the backend team's API. The base URL is configured by
`VITE_API_URL` in the frontend environment, with the existing port 5000 default.
The adapter uses the app's signed-in session.

## Expected response shapes

Profile GET returns:

```ts
type ProfileResponse = {
  profile: {
    user_id: number | string
    name: string
    email: string
    phone: string | null
    department: string
    role: string
    joiningDate: string | null
    profileImage: string | null
  }
  stats: {
    activeProjects: number | null
    teamMembers: number | null
    tasksAssigned: number | null
    tasksCompleted: number | null
  }
  projects: { id: string; name: string; progress: number | null }[]
  deadlines: { id: number | string; project: string; title: string; date: string }[]
  activity: { id: number | string; text: string; date: string }[]
}
```

Profile save returns `{ profile }`. Skills and availability currently use
per-account browser storage. Connect those controls to the agreed profile API
when server persistence is available.

Task Studio GET returns:

```ts
type StudioResponse = {
  projects: {
    id: string
    name: string
    phases: { id: number; name: string }[]
    teamLeads: { userId: number; name: string }[]
  }[]
  tasks: {
    id: number
    title: string
    description: string
    projectId: string
    projectName: string
    phaseId: number
    teamLeadId: number
    teamLeadName: string
    priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT"
    status: "TODO" | "IN_PROGRESS" | "SUBMITTED" | "COMPLETED"
    deadline: string
    startDate?: string | null
  }[]
}
```

Task create and update return `{ task }` using the task shape above. Delete
returns a successful response with JSON. The form sends project, phase and
Team Lead IDs, title, description, priority and deadline. Existing start dates
are retained when editing older tasks.

If the API is unavailable, both screens retain their layout and show an
actionable message. No project or task records are invented locally.
