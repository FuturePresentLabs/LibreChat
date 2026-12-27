import { useEffect, useState } from 'react';
import { useRecoilValue } from 'recoil';
import { AgentPanelProvider, useAgentPanelContext } from '~/Providers/AgentPanelContext';
import { Panel, isEphemeralAgent } from '~/common';
import VersionPanel from './Version/VersionPanel';
import AgentPanel from './AgentPanel';
import CoSPanel from './CoSPanel';
import store from '~/store';

export default function AgentPanelSwitch() {
  return (
    <AgentPanelProvider>
      <AgentPanelSwitchWithContext />
    </AgentPanelProvider>
  );
}

function AgentPanelSwitchWithContext() {
  const { activePanel, setCurrentAgentId } = useAgentPanelContext();
  const [showCoS, setShowCoS] = useState(false);
  const agentId = useRecoilValue(store.conversationAgentIdByIndex(0));

  useEffect(() => {
    const agent_id = agentId ?? '';
    if (!isEphemeralAgent(agent_id)) {
      setCurrentAgentId(agent_id);
    }
  }, [setCurrentAgentId, agentId]);

  const toggle = (<button onClick={() => setShowCoS(!showCoS)} style={{background:'#000',color:'#22d3ee',borderBottom:'1px solid #164e63',padding:'10px 12px',textAlign:'left',width:'100%',minHeight:44,fontWeight:700}}>{showCoS ? 'Agents' : 'CoS - JARVIS'}</button>);
  if (showCoS) return (<div style={{display:'flex',flexDirection:'column',height:'100%'}}>{toggle}<CoSPanel /></div>);
  if (activePanel === Panel.version) {
    return <VersionPanel />;
  }
  return (<div style={{display:'flex',flexDirection:'column',height:'100%'}}>{toggle}<AgentPanel /></div>);
}
