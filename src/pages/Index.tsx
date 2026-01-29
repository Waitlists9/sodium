import { FlowGradientBackground } from "@/components/FlowGradientBackground";
import { UsernameClaimForm } from "@/components/UsernameClaimForm";

const Index = () => {
  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden">
      {/* Animated gradient background - full page */}
      <FlowGradientBackground />

      {/* Main content */}
      <div className="relative z-10 flex flex-col items-center text-center px-6 max-w-2xl w-full">
        <UsernameClaimForm />
      </div>
    </div>
  );
};

export default Index;
