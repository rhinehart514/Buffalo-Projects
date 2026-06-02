import { OnboardingTour } from "./components/OnboardingTour";
import { HomeScreen } from "./HomeScreen";

export default function AppHomePage() {
  return (
    <>
      <HomeScreen />
      <OnboardingTour />
    </>
  );
}
