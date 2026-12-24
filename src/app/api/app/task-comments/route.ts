import { NextRequest, NextResponse } from "next/server"
import { auth } from "@clerk/nextjs/server"
import { getTaskCommentsByTaskId } from "@/src/db/data-access/tasks/taskComments/query"

// Comments are read through this GET route rather than a server action so the
// fetch doesn't queue behind the other server actions that fire when the task
// modal opens (GetTaskById, GetProjectUsers, GetLinkedTasks, …) — Next.js runs
// server-action calls one at a time, which is what made comments sit on
// "Loading comments..." until everything ahead of them finished.
export async function GET(req: NextRequest) {
  try {
    const session = await auth({
      acceptsToken: ["api_key", "session_token"]
    })
    if (!session?.isAuthenticated) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      )
    }

    const { searchParams } = new URL(req.url)
    const taskId = searchParams.get("taskId")
    if (!taskId) {
      return NextResponse.json(
        { success: false, error: "taskId is required" },
        { status: 400 }
      )
    }

    const limitParam = searchParams.get("limit")
    const offsetParam = searchParams.get("offset")
    const limit = limitParam ? Number(limitParam) : undefined
    const offset = offsetParam ? Number(offsetParam) : 0

    const data = await getTaskCommentsByTaskId(taskId, limit, offset)

    // Echo taskId back so the client can drop out-of-date responses when the
    // user switches tasks while a request is still in flight.
    return NextResponse.json(
      { success: true, data: { ...data, taskId } },
      { status: 200 }
    )
  } catch (error: any) {
    console.error("Error fetching task comments:", error)
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to load comments" },
      { status: 500 }
    )
  }
}
