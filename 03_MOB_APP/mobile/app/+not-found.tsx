import { FatalErrorScreen } from "@/components/FatalErrorScreen";

/** B2C `/error` and any address the app does not know: one clear sentence and the way back. */
export default function NotFoundScreen() {
  return <FatalErrorScreen />;
}
