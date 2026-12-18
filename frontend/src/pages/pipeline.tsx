import { Board } from "@/components/board/board";
import { PageTitle } from "@/components/page-title";
import { Loaded } from "@/components/states";
import { useDeals } from "@/lib/queries";

export function PipelinePage() {
  const deals = useDeals();
  return (
    // Below the navigation and down to the bottom of the window, so only the columns scroll
    <div className="-mb-10 flex h-[calc(100vh-81.75px)] flex-col">
      <PageTitle>Pipeline</PageTitle>
      <Loaded query={deals}>{(saved) => <Board deals={saved} />}</Loaded>
    </div>
  );
}
