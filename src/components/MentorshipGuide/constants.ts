/**
 * Mentorship Guide text, shown in the acknowledgement popup and on the User
 * Guides page. Kept static (no DB) — edit the wording here and both update.
 */
export const MENTORSHIP_GUIDE_TITLE = "ETL Mentorship Program"
export const MENTORSHIP_GUIDE_SUBTITLE =
  "Shaping Future Tech Leaders through Mentorship & Guidance"
export const MENTORSHIP_GUIDE_HREF = "/user-guide/mentorship"

export interface GuideLink {
  label: string
  href: string
}

export interface GuideBlock {
  title: string
  intro?: string[]
  items?: string[]
  outro?: string
  links?: GuideLink[]
  blocks?: GuideBlock[]
}

/** Heading tag and style for each nesting level of a guide block. */
export const HEADING_BY_DEPTH = [
  { Tag: "h2", className: "text-lg font-bold text-foreground" },
  { Tag: "h3", className: "text-base font-semibold text-foreground" },
  { Tag: "h4", className: "text-sm font-semibold text-foreground" }
] as const

export const GUIDE_SECTIONS: GuideBlock[] = [
  {
    title: "1. Introduction",
    intro: [
      "The ETL Mentorship Program is an initiative designed to bridge the gap between academia and the IT industry. It connects undergraduate and graduate students in IT-related disciplines with experienced industry professionals for focused, one-on-one mentorship.",
      "The program provides students with access to practical career guidance, technical insights, professional development, and industry exposure through direct interaction with experienced professionals.",
      "The program operates through Spark, ETL Online’s community platform, where mentees can explore mentor profiles, review their availability, and book mentorship sessions.",
      "Each mentee is eligible for one mentorship session per month with a selected mentor."
    ]
  },
  {
    title: "2. Program Objectives",
    intro: ["The ETL Mentorship Program aims to:"],
    items: [
      "Provide practical career guidance and industry insights.",
      "Strengthen technical and professional competencies.",
      "Improve students’ industry readiness.",
      "Connect students with experienced industry professionals.",
      "Facilitate knowledge sharing and professional networking.",
      "Encourage independent learning and career development.",
      "Provide opportunities for continued collaboration through Spark Spaces, where applicable."
    ]
  },
  {
    title: "3. Program Structure",
    blocks: [
      {
        title: "3.1 Mentorship Model",
        items: [
          "Format: One-on-one mentorship or group mentorship",
          "Mentor–Mentee Ratio: 1:1 or 1:N (group).",
          "Frequency: Based on Mentor’s availability.",
          "Session Duration: No fixed duration; mutually determined by the mentor and mentee.",
          "Mode: Online.",
          "Platform: Spark by ETL Online (https://spark.etlonline.org)."
        ],
        outro:
          "Each mentee can select a mentor based on their interests, career goals, and the mentor’s area of expertise."
      },
      {
        title: "3.2 Mentorship Workflow",
        intro: ["The mentorship process follows these steps:"],
        blocks: [
          {
            title: "Step 1: Mentor Selection (Mentee)",
            items: [
              "Mentees browse available mentor profiles on Spark.",
              "Review mentors’ professional backgrounds, expertise, and areas of interest.",
              "Select a mentor based on their requirements."
            ]
          },
          {
            title: "Step 2: Availability and Booking (Mentee)",
            items: [
              "Mentees check the selected mentor’s calendar on Spark.",
              "Review available time slots.",
              "Select a suitable slot and submit a session booking request."
            ]
          },
          {
            title: "Step 3: Request Review and Acceptance (Mentor)",
            items: [
              "Mentors receive incoming mentorship requests.",
              "Review the session request.",
              "Accept the request through Spark."
            ]
          },
          {
            title: "Step 4: Meeting Coordination (Mentor)",
            items: [
              "After accepting the request, the mentor accesses the mentee’s email address through their Spark profile.",
              "The mentor shares the online meeting link with the mentee via email.",
              "Both parties coordinate and prepare for the session."
            ]
          },
          {
            title: "Step 5: Mentorship Session",
            items: [
              "The mentor conducts the one-on-one mentorship session.",
              "The discussion focuses on the mentee’s interests, goals, challenges, and areas where they require guidance.",
              "The mentor shares relevant professional experience, industry insights, and recommendations."
            ]
          },
          {
            title: "Step 6: Feedback and Evaluation",
            items: [
              "After the session, both the mentor and mentee submit feedback and a rating through Spark.",
              "Feedback helps ETL monitor mentorship engagement and improve the program."
            ]
          },
          {
            title:
              "Step 7: Optional Follow-up Collaboration through Spark Spaces",
            items: [
              "If the mentor assigns an activity, task, or follow-up assignment, they may create a dedicated Space on Spark with the mentee.",
              "The Space can be used for communication, sharing files, managing tasks, and tracking assignment progress.",
              "Creating a Space is optional and depends on the mentor’s discretion."
            ]
          },
          {
            title: "Demo Videos",
            links: [
              { label: "Mentee Demo", href: "https://youtu.be/WhNBZxN3kbo" },
              { label: "Mentor Demo", href: "https://youtu.be/6Es3TM4bEPA" }
            ]
          }
        ]
      },
      {
        title: "3.3 Suggested Mentorship Discussion Areas",
        intro: [
          "The mentorship session can cover one or more of the following areas, depending on the mentee’s interests and the mentor’s expertise:"
        ],
        blocks: [
          {
            title: "Career Path Exploration",
            items: [
              "Discuss career interests and potential industry roles.",
              "Explore career opportunities in domains such as AI, Cybersecurity, DevOps, QA, and Software Engineering.",
              "Share professional experiences and career journey insights."
            ]
          },
          {
            title: "Technical Skills and Development",
            items: [
              "Discuss relevant technical skills and industry requirements.",
              "Identify areas for improvement.",
              "Recommend learning resources and practical approaches."
            ]
          },
          {
            title: "Project and Portfolio Guidance",
            items: [
              "Review project ideas and portfolios.",
              "Provide suggestions for improving existing projects.",
              "Guide mentees on selecting practical and relevant projects."
            ]
          },
          {
            title: "Industry Exposure and Networking",
            items: [
              "Discuss current industry trends and opportunities.",
              "Share insights on professional networking, LinkedIn, conferences, and hackathons.",
              "Introduce relevant professional communities and resources."
            ]
          },
          {
            title: "Career Readiness",
            items: [
              "Provide guidance on CV/resume development.",
              "Discuss interview preparation and professional communication.",
              "Share insights on job applications, internships, and higher education opportunities."
            ]
          }
        ],
        outro:
          "These discussion areas serve as guidance rather than a mandatory session structure. The mentor and mentee can determine the most relevant topics for their interaction."
      },
      {
        title: "3.4 Optional Follow-up Activities and Documentation",
        intro: ["Where applicable:"],
        items: [
          "Mentors may assign follow-up tasks or learning activities.",
          "Mentors may create a dedicated Spark Space for continued collaboration.",
          "Mentees can share completed assignments and receive feedback.",
          "Both parties can use the Space to communicate and track progress."
        ]
      }
    ]
  },
  {
    title: "4. Mentee Eligibility Criteria",
    intro: ["Mentees must:"],
    items: [
      "Be enrolled in undergraduate or graduate studies.",
      "Belong to IT, Computer Science, Software Engineering, or related disciplines.",
      "Demonstrate motivation for personal and professional growth.",
      "Have clear learning or career interests.",
      "Be willing to engage with industry professionals.",
      "Communicate their goals and expectations clearly.",
      "Be open to constructive feedback.",
      "Maintain professional communication throughout the mentorship process."
    ]
  },
  {
    title: "5. Mentor Eligibility Criteria",
    intro: ["Mentors must:"],
    items: [
      "Have relevant professional experience in the IT industry.",
      "Possess expertise in at least one specialized domain.",
      "Demonstrate leadership and a mentorship mindset.",
      "Be willing to share professional knowledge and industry insights.",
      "Maintain an updated professional profile on Spark.",
      "Provide their availability through the platform calendar.",
      "Maintain confidentiality and professionalism."
    ]
  },
  {
    title: "6. Mentor Responsibilities",
    intro: ["Mentors are expected to:"],
    items: [
      "Maintain an updated profile and calendar availability on Spark.",
      "Review incoming mentorship requests.",
      "Accept suitable session requests through the platform.",
      "Access the mentee’s email address through their Spark profile and share the meeting link.",
      "Conduct the mentorship session professionally.",
      "Share practical industry insights and relevant experiences.",
      "Provide constructive feedback and career guidance.",
      "Encourage independent thinking and continuous learning.",
      "Submit session feedback and ratings through Spark.",
      "Maintain professional boundaries and respect confidentiality.",
      "Create a Spark Space for follow-up assignments when necessary."
    ]
  },
  {
    title: "7. Mentee Responsibilities",
    intro: ["Mentees are expected to:"],
    items: [
      "Explore mentor profiles and select mentors relevant to their interests.",
      "Review mentor availability before booking a session.",
      "Provide accurate information when submitting booking requests.",
      "Check their email for meeting details shared by the mentor.",
      "Attend the confirmed session.",
      "Prepare relevant questions and topics for discussion.",
      "Actively participate in the mentorship session.",
      "Apply the guidance and recommendations received.",
      "Submit feedback and ratings after the session.",
      "Complete assigned activities where applicable.",
      "Maintain professional communication and respect confidentiality."
    ]
  },
  {
    title: "8. Code of Conduct",
    intro: [
      "The program operates on mutual respect, professionalism, and ethical standards.",
      "Participants must:"
    ],
    items: [
      "Maintain confidentiality of shared information.",
      "Communicate respectfully and professionally.",
      "Create a safe and supportive learning environment.",
      "Respect each other’s time and availability.",
      "Avoid inappropriate communication or behavior.",
      "Always maintain professional boundaries."
    ],
    links: [
      { label: "Read the full SPARK Code of Conduct", href: "/code-of-conduct" }
    ],
    blocks: [
      {
        title: "Liability Disclaimer",
        intro: [
          "ETLOnline.org facilitates connections between mentors and mentees through the Spark platform. The organization is not liable for decisions or outcomes resulting from mentorship interactions. Participants remain responsible for their professional and personal decisions."
        ]
      }
    ]
  },
  {
    title: "9. Monitoring and Evaluation",
    intro: [
      "The mentorship program will be monitored through platform activity and participant feedback.",
      "Program monitoring includes:"
    ],
    items: [
      "Mentorship booking requests.",
      "Mentor acceptance of session requests.",
      "Session completion tracking.",
      "Feedback and ratings submitted by both parties.",
      "Optional follow-up activities through Spark Spaces.",
      "Overall mentor and mentee engagement."
    ],
    blocks: [
      {
        title: "Feedback and Evaluation",
        items: [
          "Both mentors and mentees submit feedback and ratings after the session.",
          "Feedback is reviewed to assess the quality of mentorship interactions.",
          "Participant feedback is used to identify improvements and enhance future mentorship activities."
        ]
      }
    ]
  },
  {
    title: "10. Session Booking and Scheduling",
    intro: [
      "All mentorship sessions are scheduled through the mentor’s availability calendar on Spark."
    ],
    items: [
      "Mentors are responsible for maintaining their calendar availability.",
      "Mentees can view available slots before submitting a booking request.",
      "Mentees select a suitable slot based on the mentor’s availability.",
      "Mentors review and accept incoming requests.",
      "Following acceptance, mentors share the meeting link with mentees via email.",
      "Session duration is mutually determined by the mentor and mentee; no fixed duration is prescribed."
    ]
  },
  {
    title: "11. Conclusion",
    intro: [
      "The ETL Mentorship Program provides students with direct access to experienced industry professionals through a structured yet flexible mentorship model.",
      "By facilitating mentor discovery, session booking, professional interaction, and feedback collection through Spark, ETL aims to make industry guidance more accessible to students.",
      "Through optional follow-up collaboration and continued engagement, the program encourages students to apply the knowledge gained and take meaningful steps toward their professional development."
    ]
  }
]
