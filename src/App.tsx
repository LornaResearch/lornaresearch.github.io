import { lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { MotionConfig } from "motion/react";
import { MainLayout } from "./layouts/MainLayout";
import Home from "./pages/Home";
import { LangProvider } from "./i18n/LangProvider";

const Publications = lazy(() => import("./pages/Publications"));
const PublicationPage = lazy(() => import("./pages/PublicationPage"));
const NotFound = lazy(() => import("./pages/NotFound"));

export default function App() {
  return (
    <LangProvider>
    <MotionConfig reducedMotion="user">
      <BrowserRouter>
        <Routes>
          <Route element={<MainLayout />}>
            <Route index element={<Home />} />
            <Route path="publications" element={<Publications />} />
            <Route path="publications/:slug" element={<PublicationPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </MotionConfig>
    </LangProvider>
  );
}
