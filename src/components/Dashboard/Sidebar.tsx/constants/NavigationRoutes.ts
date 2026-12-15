import { SiteRoutes } from "@/src/components/Dashboard/Sidebar.tsx/nav-types"

import {
  Beaker,
  Boxes,
  Calendar,
  CalendarClock,
  CalendarDays,
  Handshake,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  Lightbulb,
  MessageSquare,
  Network,
  Newspaper,
  SearchCheck,
  Send,
  User,
  Group
} from "lucide-react"
import { MENTOR_PERMISSION, STUDENT_PERMISSION } from "@/src/utils/constants"

export const siteRoutes: SiteRoutes = {
  navMain: [
    // For future use
    // {
    //   title: "Analytics Dashboard",
    //   url: "/dashboard",
    //   icon: LayoutDashboard
    // },
    {
      title: "Profile",
      url: "/profile",
      icon: User
      // For future use
      // items: [
      //   {
      //     title: "Bio",
      //     url: "/profile/?tab=basic"
      //   },
      //   {
      //     title: "Rewards",
      //     url: "/profile/?tab=rewards"
      //   },
      //   {
      //     title: "Activity",
      //     url: "/profile/?tab=activity"
      //   },
      //   {
      //     title: "Schedule",
      //     url: "/profile/?tab=calendar"
      //   }
      // ]
    },
    {
      title: "Connections",
      url: "/connections",
      icon: Network
    },
    {
      title: "Posts",
      url: "/posts",
      icon: Newspaper,
      permission: "posting.view"
    },
    {
      title: "Chat",
      url: "/chat",
      icon: MessageSquare,
      permission: "chat.view"
    },
    {
      title: "Events",
      url: "/events",
      icon: Calendar,
      permission: "events.view"
    },
    {
      title: "Communities",
      url: "/communities",
      icon: Group
    },
    // Student-only item
    {
      title: "Find a Mentor",
      url: "/mentors",
      icon: SearchCheck,
      permission: STUDENT_PERMISSION
    },
    {
      title: "Advisor's Requests",
      url: "/profile/advisor-requests",
      icon: Inbox,
      permission: "advisory.advisor.view_requests"
    },
    // Mentor-only item (users who can add availability)
    {
      title: "View Your Calendar",
      url: "/profile/availability",
      icon: CalendarDays,
      permission: MENTOR_PERMISSION
    },
    {
      title: "Your Mentorship Sessions",
      url: "/profile/engagements",
      icon: Handshake,
      permission: MENTOR_PERMISSION
    },
    {
      // Same page + permission as the "Session Requests" button on the
      // mentor's profile (and the page's own guard)
      title: "Mentoring Requests",
      url: "/profile/session-requests",
      icon: CalendarClock,
      permission: MENTOR_PERMISSION
    }
  ],
  testNav: [
    {
      title: "Test",
      url: "#",
      icon: Beaker,
      items: [
        {
          title: "Team Collaboration",
          url: "/test/team-collaboration"
        },
        {
          title: "Learning Hub",
          url: "/test/learning-hub"
        },
        {
          title: "Marketplace",
          url: "/test/marketplace"
        }
      ]
    }
  ],
  navSecondary: [
    {
      title: "Support",
      url: "/support",
      icon: LifeBuoy
    },
    {
      title: "Feedback",
      url: "/feedback",
      icon: Send
    }
  ],
  shortcuts: []
}
