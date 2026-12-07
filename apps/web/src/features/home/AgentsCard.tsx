import { copy } from "@app/core/copy";
import { DateDivider } from "../../components/shell/MessageRow";
import { RowsSkeleton } from "../../components/ui/Skeleton";
import { AgentLine } from "../follow/AgentLine";
import { useAgentProfiles } from "../follow/useFollowed";

/** The house agents beside the rooms: what copying each one's calls would have made, and Follow. */
export function AgentsCard() {
  const agents = useAgentProfiles();
  return (
    <section aria-label={copy.shell.agentsCard}>
      <DateDivider label={copy.shell.agentsCard} />
      <p className="mb-1 text-meta text-mute-text">{copy.shell.agentsCardAbout}</p>
      {!agents.length ? <RowsSkeleton rows={4} mark /> : null}
      <ul className="-mx-3 flex flex-col">
        {agents.map(({ followed, q }) => (
          <li key={followed.address}>
            <AgentLine address={followed.address} name={followed.name} q={q} />
          </li>
        ))}
      </ul>
    </section>
  );
}
