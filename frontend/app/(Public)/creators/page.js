import Navbar from "@/components/Public/Navbar/Navbar";
import Footer from "@/components/Public/Footer/Footer";
import CreatorsHero from "@/components/Public/Creators/CreatorsHero";
import CreatorIdentity from "@/components/Public/Creators/CreatorIdentity";
import CreatorDiscovery from "@/components/Public/Creators/CreatorDiscovery";
import CreatorCollaboration from "@/components/Public/Creators/CreatorCollaboration";
import CreatorProduction from "@/components/Public/Creators/CreatorProduction";
import CreatorFinalCTA from "@/components/Public/Creators/CreatorFinalCTA";

export const metadata = {
  title: "For Creators | Creatorlink",
  description:
    "CreatorLink helps content creators and influencers showcase their portfolio, connect with brands and discover collaboration opportunities.",
};

export default function CreatorsPage() {
  return (
    <main className="min-h-screen bg-transparent text-foreground overflow-hidden">
      <Navbar />
      <CreatorsHero />
      <CreatorIdentity />
      <CreatorDiscovery />
      <CreatorCollaboration />
      <CreatorProduction />
      <CreatorFinalCTA />
      <Footer />
    </main>
  );
}