import { useEffect } from "react";
import { Outlet, Route, Routes } from "react-router-dom";
import { LoginForm, AuthCheck, Navbar, Chatbar, ChatPage, PageNotFound, SongWish } from './index'
import { toast, ToastContainer } from "react-toastify";
import SelectUser from "./pages/SelectUser.jsx";
import PopupWish from "./Birthday/PopupWish.jsx";
import BirthdayCarousel from "./Birthday/BirthdayCarousel.jsx";
import { useUser } from "./context/UserContext.jsx";
import { listenForForegroundNotifications } from "./notification.js";
import MediaLibrary from "./pages/MediaLibrary.jsx";


function App() {
  const { user } = useUser();
  useEffect(() => {
    if (user?.notificationEnabled) void listenForForegroundNotifications();
  }, [user?._id, user?.notificationEnabled]);

  function Layout() {
    return (
      <div className="flex h-dvh min-h-0 flex-col overflow-hidden">
        <Navbar />
        <div className="flex min-h-0 flex-1">
          <Chatbar />
          <main className="min-w-0 flex-1"><Outlet /></main>
        </div>
      </div>
    )
  }
  return (
    <>


      <Routes>
        <Route path="/login" element={<LoginForm />} />
        <Route element={<AuthCheck />}>
          <Route element={<Layout />}>
            <Route path="/" element={<SelectUser />} />
          <Route path="/chat/:conversationId" element={<ChatPage />} />
          <Route path="/media" element={<MediaLibrary />} />
          </Route>
          <Route path="*" element={<PageNotFound />} />
        </Route>

        <Route path="/birthday/popup-wish" element={<PopupWish />} />
        <Route path="/birthday/card-wish" element={<BirthdayCarousel />} />
        <Route path="/birthday/song-wish" element={<SongWish />} />
      </Routes>
      <ToastContainer position="bottom-right" theme="light" autoClose={2200} newestOnTop closeButton={false} limit={3} toastClassName="!min-h-0 !rounded-xl !border !border-border !bg-card !px-3 !py-2 !text-sm !text-foreground !shadow-lg" />
    </>
  );
}

export default App;
