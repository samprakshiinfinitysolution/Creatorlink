import Navbar from "@/components/Public/Navbar/Navbar";
import Hero from "@/components/Public/Home/Hero";
import CreatorShowcase from "@/components/Public/Home/CreatorShowcase";
import CreatorDiscovery from "@/components/Public/Home/CreatorDiscovery";
import CuratedCatalog from "@/components/Public/Home/CuratedCatalog";
import SpotlightCarousel from "@/components/Public/Home/SpotlightCarousel";
import MaisonProtocol from "@/components/Public/Home/MaisonProtocol";
import EnterpriseLuxury from "@/components/Public/Home/EnterpriseLuxury";
import PlatformStats from "@/components/Public/Home/PlatformStats";
import TrustedBrands from "@/components/Public/Home/TrustedBrands";
import SalonTestimonials from "@/components/Public/Home/SalonTestimonials";
import ProtocolArchitecture from "@/components/Public/Home/ProtocolArchitecture";
import CollaborationCTA from "@/components/Public/Home/CollaborationCTA";
import Footer from "@/components/Public/Footer/Footer";
import ThreeDotLoader from "@/components/common/Loader/ThreeDotLoader";
import ScrollReveal from "@/components/theme/ScrollReveal";

export default function Home() {
  return (
    <main className="min-h-screen bg-transparent text-foreground">
      <ThreeDotLoader />
      <Navbar />
      <Hero />
      <CreatorShowcase />
      <ScrollReveal direction="up"><CreatorDiscovery /></ScrollReveal>
      <CuratedCatalog />
      <ScrollReveal direction="up"><SpotlightCarousel /></ScrollReveal>
      <ScrollReveal direction="up"><MaisonProtocol /></ScrollReveal>
      <ScrollReveal direction="up"><EnterpriseLuxury /></ScrollReveal>
      <ScrollReveal direction="up"><PlatformStats /></ScrollReveal>
      <ScrollReveal direction="up"><TrustedBrands /></ScrollReveal>
      <ScrollReveal direction="up"><SalonTestimonials /></ScrollReveal>
      <ScrollReveal direction="up"><ProtocolArchitecture /></ScrollReveal>
      <ScrollReveal direction="up"><CollaborationCTA /></ScrollReveal>
      <Footer />
    </main>
  );
}
