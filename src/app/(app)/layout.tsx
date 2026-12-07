import { redirect } from "next/navigation";
import { getCurrentProfile } from "@/services/auth.service";
import { BottomNav } from "@/components/layout/bottom-nav";
import { OnboardingTour } from "@/components/onboarding/onboarding-tour";

/** Authenticated shell: forces profile setup before anything else. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const profile = await getCurrentProfile();
  if (!profile) redirect("/login");
  if (!profile.onboarding_completed) redirect("/onboarding");

  return (
    <div className="mx-auto min-h-dvh max-w-md">
      {children}
      <BottomNav />
      {!profile.tour_completed ? <OnboardingTour /> : null}
    </div>
  );
}
