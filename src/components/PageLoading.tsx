import LoadingScreen from "./LoadingScreen";
import { useDelayedFlag } from "../lib/useDelayedFlag";

/** Shows the loading screen only when a page's initial data takes longer than 300ms. */
export default function PageLoading({ loading }: { loading: boolean }) {
  const show = useDelayedFlag(loading, 300);
  return <LoadingScreen visible={show} />;
}
