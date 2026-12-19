import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { DataProvider } from './context/data'
import { FiltersProvider } from './context/filters'
import { JobsProvider } from './context/jobs'
import { ToastProvider } from './context/toast'
import { Layout } from './components/layout/Layout'
import { Overview } from './pages/Overview'
import { SearchPage } from './pages/Search'
import { Trends } from './pages/Trends'
import { Jobs } from './pages/Jobs'
import { JobFormPage } from './pages/JobForm'
import { JobDetail } from './pages/JobDetail'
import { Sources } from './pages/Sources'
import { NotFound } from './pages/NotFound'

export function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <DataProvider>
          <FiltersProvider>
            <JobsProvider>
              <Routes>
                <Route element={<Layout />}>
                  <Route index element={<Overview />} />
                  <Route path="search" element={<SearchPage />} />
                  <Route path="trends" element={<Trends />} />
                  <Route path="jobs" element={<Jobs />} />
                  <Route path="jobs/new" element={<JobFormPage />} />
                  <Route path="jobs/:id" element={<JobDetail />} />
                  <Route path="jobs/:id/edit" element={<JobFormPage />} />
                  <Route path="sources" element={<Sources />} />
                  <Route path="*" element={<NotFound />} />
                </Route>
              </Routes>
            </JobsProvider>
          </FiltersProvider>
        </DataProvider>
      </ToastProvider>
    </BrowserRouter>
  )
}
