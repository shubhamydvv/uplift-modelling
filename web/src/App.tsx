import { FlaskConical, Megaphone, Scale, Target, Users } from "lucide-react";
import { useState } from "react";
import { go } from "./kit/hooks";
import { Shell, type Action } from "./kit/shell";
import { NextTest } from "./pages/next-test";
import { People } from "./pages/people";
import { EXAMPLES, Planner } from "./pages/planner";
import { Trust } from "./pages/trust";
import type { Campaign } from "./planning";

export default function App() {
  const [campaign, setCampaign] = useState<Campaign>(EXAMPLES["Starting example"]);
  const actions: Action[] = Object.entries(EXAMPLES).map(([name, c]) => ({ group: "Try a campaign", label: name, icon: Megaphone, run: () => { setCampaign(c); go(""); } }));
  return (
    <Shell icon={Target} name="Ad planner" sub="Uplift modelling" actions={actions}
      pages={[
        { path: "", label: "Planner", icon: Target, view: <Planner campaign={campaign} setCampaign={setCampaign} /> },
        { path: "people", label: "Who responds", icon: Users, view: <People /> },
        { path: "trust", label: "Can we trust it?", icon: Scale, view: <Trust /> },
        { path: "test", label: "New test", icon: FlaskConical, view: <NextTest /> },
      ]}
      foot={<><span>Built on a real experiment with 14 million people, published by Criteo.</span><span>Data: Criteo Uplift Prediction Dataset v2.1, CC BY-NC-SA 4.0. Money values are examples you can change.</span></>} />
  );
}
