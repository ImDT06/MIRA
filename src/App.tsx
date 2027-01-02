import * as Tooltip from '@radix-ui/react-tooltip'
import { Navigate, Outlet, Route, Routes } from 'react-router'
import { LivePage } from './features/live/LivePage'
import { Toaster } from './components/ui/Toaster'
import { ComponentsPage } from './demo/ComponentsPage'
import { DemoPanel } from './demo/DemoPanel'
import { ForgotPage, LoginPage, OtpPage, RegisterPage } from './features/auth/AuthPages'
import { AutomationPage, WorkflowConfigPage } from './features/automation/AutomationPages'
import { ChatPage } from './features/chat/ChatPage'
import { HomePage } from './features/home/HomePage'
import { NotificationsPage } from './features/home/NotificationsPage'
import { JobsPage } from './features/jobs/JobsPage'
import { MePage } from './features/me/MePage'
import { MemoryPage } from './features/memory/MemoryPage'
import { ActivityPage } from './features/permissions/ActivityPage'
import { ConnectionsPage } from './features/permissions/ConnectionsPage'
import { SettingsPage } from './features/settings/SettingsPage'
import { CalendarPage } from './features/space/CalendarPage'
import { GoalsPage } from './features/space/GoalsPage'
import { NotesPage } from './features/space/NotesPage'
import { EventPage } from './features/space/EventPage'
import { GoalPage } from './features/space/GoalPage'
import { NotePage } from './features/space/NotePage'
import { TaskPage } from './features/space/TaskPage'
import { Ringing } from './features/reminders/Ringing'
import { TasksPage } from './features/space/TasksPage'
import { AppShell } from './layout/AppShell'
import { useApp } from './store/useApp'

function RequireAuth() {
  const signedIn = useApp((state) => state.currentEmail !== null)
  return signedIn ? <Outlet /> : <Navigate to="/login" replace />
}

function GuestOnly() {
  const signedIn = useApp((state) => state.currentEmail !== null)
  return signedIn ? <Navigate to="/" replace /> : <Outlet />
}

// Số màn hình (S01–S27) theo D3. S05, S09, S11, S24 là sheet mở từ các màn dưới đây.
export function App() {
  return (
    <Tooltip.Provider delayDuration={350}>
      <Routes>
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/otp" element={<OtpPage />} />
          <Route path="/forgot" element={<ForgotPage />} />
        </Route>
        <Route element={<RequireAuth />}>
          <Route path="/live" element={<LivePage />} />
          <Route element={<AppShell />}>
            <Route index element={<HomePage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="chat" element={<ChatPage />} />
            <Route path="chat/thread" element={<ChatPage />} />
            <Route path="space">
              <Route index element={<Navigate to="tasks" replace />} />
              <Route path="tasks" element={<TasksPage />} />
              <Route path="tasks/:id" element={<TaskPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="calendar/:id" element={<EventPage />} />
              <Route path="notes" element={<NotesPage />} />
              <Route path="notes/:id" element={<NotePage />} />
              <Route path="goals" element={<GoalsPage />} />
              <Route path="goals/:id" element={<GoalPage />} />
            </Route>
            <Route path="memory" element={<MemoryPage />} />
            <Route path="me" element={<MePage />} />
            <Route path="me/jobs" element={<JobsPage />} />
            <Route path="me/automation" element={<AutomationPage />} />
            <Route path="me/automation/:id" element={<WorkflowConfigPage />} />
            <Route path="me/connections" element={<ConnectionsPage />} />
            <Route path="me/activity" element={<ActivityPage />} />
            <Route path="me/settings" element={<SettingsPage />} />
            <Route path="me/ui" element={<ComponentsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Ringing />
      <Toaster />
      <DemoPanel />
    </Tooltip.Provider>
  )
}
