import NotificationBar from "@/components/NotificationBar";
import Header from "@/components/Header";
import CourtHome from "@/components/court/CourtHome";
import Footer from "@/components/Footer";

const Index = () => {
  return (
    <div className="min-h-screen bg-background">
      <NotificationBar />
      <Header />
      <main>
        <CourtHome />
      </main>
      <Footer />
    </div>
  );
};

export default Index;
