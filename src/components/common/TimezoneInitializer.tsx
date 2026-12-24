"use client"

import { useEffect } from "react"
import moment from "moment-timezone"
import { DEFAULT_TIMEZONE } from "@/src/utils/constants"

export default function TimezoneInitializer() {
  useEffect(() => {
    moment.tz.setDefault(DEFAULT_TIMEZONE)
  }, [])
  return null
}
