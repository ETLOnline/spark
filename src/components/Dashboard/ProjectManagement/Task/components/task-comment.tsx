"use client"
import {
  useState,
  useEffect,
  useRef,
  useCallback,
  Dispatch,
  SetStateAction
} from "react"
import { Button } from "@/src/components/ui/button"
import Tiptap from "@/src/components/common/Tiptap/TiptapRichEditor"
import { Avatar, AvatarFallback, AvatarImage } from "@/src/components/ui/avatar"
import { useServerAction } from "@/src/hooks/useServerAction"
import { useToast } from "@/src/hooks/use-toast"
import { SelectTaskComment, SelectUser } from "@/src/db/schema"
import { GetProjectUsersAction } from "@/src/server-actions/ProjectManagement/projectManagement"
import { Card, CardContent } from "@/src/components/ui/card"
import { useAtomValue } from "jotai"
import { userStore } from "@/src/store/user/userStore"
import { formatRelativeTime } from "@/src/utils/helpers"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "@/src/components/ui/dropdown-menu"
import { MoreVertical } from "lucide-react"
import {
  CreateTaskCommentAction,
  DeleteTaskCommentAction,
  UpdateTaskCommentAction
} from "@/src/server-actions/Tasks/TaskComment"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from "@/src/components/ui/alert-dialog"
import ImageLightbox from "@/src/components/common/LightBox"
import { TASK_RICH_TEXT_CHAR_LIMIT } from "../../constants/projectManagment"

interface TaskCommentFormProps {
  taskId: string
  isSprintCompleted?: boolean
  refetchComments?: boolean
  setRefetchComments?: Dispatch<SetStateAction<boolean>>
  projectId: string
  isOpen: boolean | undefined
}
const COMMENTS_PER_LOAD = 4

export function TaskComment({
  taskId,
  isSprintCompleted,
  refetchComments,
  setRefetchComments,
  projectId,
  isOpen
}: TaskCommentFormProps) {
  const authUser = useAtomValue(userStore.AuthUser)
  const userId = authUser?.unique_id
  const [mentionUsers, setMentionUsers] = useState<SelectUser[]>([])
  const { toast } = useToast()
  const [commentContent, setCommentContent] = useState("")
  const [isAddingComment, setIsAddingComment] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [comments, setComments] = useState<SelectTaskComment[]>([])
  const [isConfirmDeleteOpen, setIsConfirmDeleteOpen] = useState(false)
  const [CommentToDelete, setCommentToDelete] = useState<number | null>(null)
  const [CommentToUpdate, setCommentToUpdate] = useState<number | null>(null)
  const [totalCount, setTotalCount] = useState(0)
  const [loadingComments, setLoadingComments] = useState(false)
  const [commentsError, setCommentsError] = useState<string | null>(null)

  // Current comments length + current taskId, read inside loadComments without
  // re-creating it: the length drives the Load More offset, and the taskId lets
  // us discard responses that arrive after the user switched tasks.
  const commentsRef = useRef<SelectTaskComment[]>([])
  const taskIdRef = useRef(taskId)
  useEffect(() => {
    commentsRef.current = comments
  }, [comments])
  useEffect(() => {
    taskIdRef.current = taskId
  }, [taskId])

  const hasMoreComments = comments.length < totalCount

  const [lightboxOpen, setLightboxOpen] = useState(false)
  const [lightboxImages, setLightboxImages] = useState<string[]>([])
  const [lightboxIndex, setLightboxIndex] = useState(0)

  const [
    creatingComment,
    createCommentRes,
    createCommentErr,
    triggerCreateComment
  ] = useServerAction(CreateTaskCommentAction)

  const [updateCommentLoading, , , UpdateComment] = useServerAction(
    UpdateTaskCommentAction
  )

  const [DeleteCommentLoading, , , DeleteComment] = useServerAction(
    DeleteTaskCommentAction
  )

  // Load a page of comments via the GET route. reset=true loads the first page
  // (offset 0, newest comments); otherwise it loads the next page starting at
  // the current comment count. The response is awaited and applied here with
  // functional updates, and stale responses (task switched mid-flight) are
  // dropped by comparing the requested taskId against the latest one.
  const loadComments = useCallback(
    async (reset: boolean) => {
      if (!taskId) return
      const requestedTaskId = taskId
      const offset = reset ? 0 : commentsRef.current.length

      setLoadingComments(true)
      setCommentsError(null)
      try {
        const params = new URLSearchParams({
          taskId: requestedTaskId,
          limit: String(COMMENTS_PER_LOAD),
          offset: String(offset)
        })
        const res = await fetch(`/api/app/task-comments?${params.toString()}`)
        const body = await res.json()

        // Drop out-of-date responses — the user may have switched tasks while
        // this request was in flight.
        if (requestedTaskId !== taskIdRef.current) return

        if (!res.ok || !body?.success || !body?.data) {
          setCommentsError(body?.error || "Failed to load comments")
          return
        }

        const { comments: newComments, totalCount: serverTotal } = body.data
        setTotalCount(Number(serverTotal) || 0)
        if (reset) {
          setComments(newComments)
        } else {
          setComments((prev) => {
            const existingIds = new Set(prev.map((c) => c.id))
            return [
              ...prev,
              ...newComments.filter(
                (c: SelectTaskComment) => !existingIds.has(c.id)
              )
            ]
          })
        }
      } catch (err) {
        if (requestedTaskId !== taskIdRef.current) return
        console.error("Error loading task comments:", err)
        setCommentsError("Failed to load comments")
      } finally {
        if (requestedTaskId === taskIdRef.current) setLoadingComments(false)
      }
    },
    [taskId]
  )

  // Load on taskId change (not gated on isOpen — the full task page never
  // passes it), resetting prior state so comments from a previously opened
  // task can't linger when switching tasks inside the modal.
  useEffect(() => {
    if (!taskId) return
    setComments([])
    commentsRef.current = []
    setTotalCount(0)
    setCommentsError(null)
    loadComments(true)
  }, [taskId, loadComments])

  useEffect(() => {
    if (!projectId) return
    GetProjectUsersAction(projectId).then((res) => {
      if (res?.success && res?.data) {
        setMentionUsers(
          res.data.map((u) => u.user).filter(Boolean) as SelectUser[]
        )
      }
    })
  }, [projectId])

  useEffect(() => {
    if (refetchComments) {
      loadComments(true)
      setRefetchComments?.(false)
    }
  }, [refetchComments, loadComments, setRefetchComments])

  useEffect(() => {
    if (createCommentRes?.success && createCommentRes?.data) {
      setCommentContent("")
      setIsAddingComment(false)
      toast({
        title: "Comment added successfully",
        duration: 3000
      })

      const newCommentWithUser = {
        ...createCommentRes.data,
        user: authUser as SelectUser
      }

      setComments((prev) => {
        if (prev.some((c) => c.id === newCommentWithUser.id)) return prev
        return [newCommentWithUser, ...prev]
      })

      setTotalCount((prev) => prev + 1)
    }
  }, [createCommentRes, authUser])

  const handleSubmit = () => {
    if (isAddingComment) {
      handleAddComment()
    } else if (isEditing) {
      handleUpdateCommment()
    }
  }

  const handleAddComment = () => {
    if (commentContent.trim()) {
      triggerCreateComment({
        task_id: taskId,
        user_id: userId,
        content: commentContent
      })
    }
  }

  const handleLoadMore = () => {
    loadComments(false)
  }

  const availableUsers = mentionUsers.filter(
    (user) => user.unique_id !== authUser?.unique_id
  )

  const handleDeleteComment = async (commentId: number | null) => {
    try {
      if (!commentId) return

      await DeleteComment(commentId)

      setComments((prevComments) =>
        prevComments.filter((comment) => comment.id !== commentId)
      )
      setTotalCount((prev) => Math.max(0, prev - 1))

      toast({
        title: "Comment deleted successfully",
        duration: 3000
      })
    } catch {
      toast({
        title: "Error deleting comment",
        description: "An error occurred while trying to delete the comment.",
        duration: 3000,
        variant: "destructive"
      })
    }
  }

  const handleUpdateCommment = async () => {
    try {
      if (!commentContent.trim() || !CommentToUpdate) return

      const res = await UpdateComment(CommentToUpdate, commentContent)

      if (res?.success && res?.data) {
        setComments((prevComments) =>
          prevComments.map((comment) =>
            comment.id === CommentToUpdate
              ? (res.data as SelectTaskComment)
              : comment
          )
        )
        setIsEditing(false)
        toast({
          title: "Comment updated successfully",
          duration: 3000
        })
      }
    } catch {
      toast({
        title: "Error updating comment",
        description: "An error occurred while trying to update the comment.",
        duration: 3000,
        variant: "destructive"
      })
    }
  }

  const loading =
    creatingComment || updateCommentLoading || DeleteCommentLoading

  const handleCommentImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement

    // ✅ Only react to IMG clicks
    if (target.tagName !== "IMG") return

    // ⛔ Stop ONLY image click from bubbling
    e.preventDefault()
    e.stopPropagation()

    // 🛑 If lightbox already open, do nothing
    if (lightboxOpen) return

    const img = target as HTMLImageElement

    const commentContent = img.closest(".rich-editor")
    if (!commentContent) return

    const images = Array.from(commentContent.querySelectorAll("img")).map(
      (img) => img.src
    )

    const index = images.indexOf(img.src)

    setLightboxImages(images)
    setLightboxIndex(index >= 0 ? index : 0)
    setLightboxOpen(true)
  }

  return (
    <>
      <div className="grid gap-4">
        <div className="grid gap-2">
          {isAddingComment || isEditing ? (
            <div className="space-y-3">
              <Tiptap
                value={commentContent}
                onChange={setCommentContent}
                editable={!isSprintCompleted}
                image_uploading={true}
                entity="task-comments"
                showMentions={true}
                mentionUsers={availableUsers}
                limit={TASK_RICH_TEXT_CHAR_LIMIT}
              />
              <div className="flex gap-2 justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setCommentContent("")
                    setIsEditing(false)
                    setIsAddingComment(false)
                  }}
                  disabled={creatingComment}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  onClick={handleSubmit}
                  disabled={
                    !commentContent.trim() ||
                    creatingComment ||
                    isSprintCompleted
                  }
                  loading={loading}
                >
                  {isEditing ? "Update Comment" : "Comment"}
                </Button>
              </div>
            </div>
          ) : (
            <div
              className="min-h-[80px] border border-input rounded-md p-3 cursor-pointer hover:bg-card transition-colors flex items-center text-muted-foreground"
              onClick={() => setIsAddingComment(true)}
            >
              Write your comment here...
            </div>
          )}
        </div>
      </div>

      {/* LISTING THE COMMENTS */}
      <div className="grid gap-4 mt-4">
        {isEditing ? null : comments.length > 0 ? (
          comments.map((comment) => (
            <Card
              key={`${comment.id}-${comment.created_at}`}
              className="bg-card text-foreground border border-border"
            >
              <CardContent className="p-3 sm:p-4 flex items-start gap-2 sm:gap-3 min-w-0">
                <div className="flex flex-row items-start gap-2 flex-1 min-w-0">
                  <Avatar className="h-8 w-8 flex-shrink-0">
                    <AvatarImage
                      src={
                        comment?.user?.profile_url || "/placeholder-user.jpg"
                      }
                    />
                    <AvatarFallback>
                      {comment?.user?.first_name[0]}
                      {comment?.user?.last_name[0]}
                    </AvatarFallback>
                  </Avatar>
                  <div className="grid gap-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                      <div className="font-semibold truncate min-w-0">
                        {comment?.user?.first_name} {comment?.user?.last_name}
                      </div>
                      <div className="text-xs text-muted-foreground flex-shrink-0">
                        {comment?.created_at
                          ? formatRelativeTime(comment?.created_at)
                          : ""}
                      </div>
                    </div>
                    {comment.type === "history" ? (
                      <div className="text-sm space-y-3 min-w-0">
                        {Array.isArray(comment.task_history)
                          ? comment.task_history.map((item: any, i: number) => (
                              <div
                                key={i}
                                className="border-l-2 border-muted pl-3 min-w-0"
                              >
                                <div className="font-semibold text-foreground [overflow-wrap:anywhere]">
                                  {item.key}:
                                </div>

                                <div className="text-muted-foreground flex flex-wrap items-center gap-2 mt-0.5 min-w-0">
                                  <span className="line-through opacity-70 [overflow-wrap:anywhere]">
                                    {item.old === " " ? "N/A" : item.old}
                                  </span>
                                  <span className="flex-shrink-0">→</span>
                                  <span className="text-foreground [overflow-wrap:anywhere]">
                                    {item.new}
                                  </span>
                                </div>
                              </div>
                            ))
                          : null}
                      </div>
                    ) : (
                      <div
                        className="text-sm rich-editor min-w-0 [overflow-wrap:anywhere]"
                        onClick={
                          lightboxOpen ? undefined : handleCommentImageClick
                        }
                        dangerouslySetInnerHTML={{ __html: comment.content }}
                      />
                    )}
                  </div>
                </div>
                {comment.type === "comment" && comment.user_id === userId ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="sm">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem
                        onClick={() => {
                          setIsEditing(true)
                          setCommentContent(comment.content)
                          setCommentToUpdate(comment.id)
                        }}
                      >
                        Edit
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onClick={() => {
                          setIsConfirmDeleteOpen(true)
                          setCommentToDelete(comment.id)
                        }}
                        className="text-red-600"
                      >
                        Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </CardContent>
            </Card>
          ))
        ) : loadingComments ? (
          <div className="text-center py-4 text-muted-foreground">
            Loading comments...
          </div>
        ) : commentsError ? (
          <div className="flex flex-col items-center gap-2 py-4 text-center">
            <p className="text-sm text-muted-foreground">{commentsError}</p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => loadComments(true)}
            >
              Retry
            </Button>
          </div>
        ) : (
          <div className="text-center py-4 text-muted-foreground">
            No comments yet. Be the first to add one!
          </div>
        )}
        {hasMoreComments && !loadingComments && (
          <div className="flex justify-center mt-4">
            <Button
              onClick={handleLoadMore}
              disabled={loadingComments}
              loading={loadingComments}
              variant="outline"
            >
              {loadingComments ? "Loading more..." : "Load More"}
            </Button>
          </div>
        )}
      </div>
      {/* LISTING COMMENT END HERE */}

      {/* LIGHTBOX */}
      <ImageLightbox
        open={lightboxOpen}
        images={lightboxImages}
        index={lightboxIndex}
        onClose={() => setLightboxOpen(false)}
      />

      {/* Confirmation Modal for deleting a comment */}
      <AlertDialog
        open={isConfirmDeleteOpen}
        onOpenChange={setIsConfirmDeleteOpen}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Comment </AlertDialogTitle>
            <AlertDialogDescription>
              By leaving this, you will also be removed from related spaces.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              loading={DeleteCommentLoading}
              onClick={async () => handleDeleteComment(CommentToDelete)}
            >
              Delete Comment
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
