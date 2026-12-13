import { LoadingView } from "@/components/states";

// Route-level loading state (FAC-52). Not at the root: a root loading.tsx makes every page stream,
// so notFound() can no longer send a real 404 and content is swapped in after the page loads.
export default function Loading() {
  return <LoadingView />;
}
