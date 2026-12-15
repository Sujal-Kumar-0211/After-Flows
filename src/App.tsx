import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom'
import { Header } from '@/components/Header'
import { Footer } from '@/components/Footer'
import { ScrollToTop } from '@/components/ScrollToTop'
import { ToastProvider } from '@/components/ToastProvider'
import { HomePage } from '@/pages/HomePage'
import { StudioPage } from '@/pages/StudioPage'
import { VoiceLibraryPage } from '@/pages/VoiceLibraryPage'
import { PricingPage } from '@/pages/PricingPage'
import { ApiPage } from '@/pages/ApiPage'
import { AgentsPage } from '@/pages/AgentsPage'
import { AboutPage } from '@/pages/AboutPage'
import { LegalPage } from '@/pages/LegalPage'
import { NotFoundPage } from '@/pages/NotFoundPage'
import { SettingsPage } from '@/pages/SettingsPage'

function MarketingLayout() {
  return (
    <div className="site-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <ToastProvider>
        <ScrollToTop />
        <Routes>
          <Route element={<MarketingLayout />}>
            <Route index element={<HomePage />} />
            <Route path="/voices" element={<VoiceLibraryPage />} />
            <Route path="/pricing" element={<PricingPage />} />
            <Route path="/api" element={<ApiPage />} />
            <Route path="/agents" element={<AgentsPage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/license" element={<LegalPage kind="license" />} />
            <Route path="/privacy" element={<LegalPage kind="privacy" />} />
            <Route path="/terms" element={<LegalPage kind="terms" />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
          <Route path="/studio" element={<StudioPage />} />
        </Routes>
      </ToastProvider>
    </BrowserRouter>
  )
}
