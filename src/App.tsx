import { useEffect } from 'react';
import { useApp } from './core/store';
import { getModule } from './modules';
import { Stage } from './render/Stage';
import { Home } from './ui/Home';
import { Report } from './ui/Report';
import { TopBar } from './ui/TopBar';
import { StepRail } from './ui/StepRail';
import { PanelShell } from './ui/PanelShell';
import { Toast } from './ui/Toast';
import { Icon } from './ui/Icon';
import { exposeTestHooks } from './core/testHooks';

function Procedure() {
  const moduleId = useApp((s) => s.moduleId);
  const stepIndex = useApp((s) => s.stepIndex);
  const mod = getModule(moduleId);
  const step = mod.steps[Math.min(stepIndex, mod.steps.length - 1)];
  return (
    <div className="proc" data-step={step.id}>
      <Stage focus={step.focus} StepScene={step.Scene} />
      <TopBar mod={mod} />
      <StepRail steps={mod.steps} />
      <div className="hud" aria-live="polite">
        <Icon name={step.icon} fill />
        <span>{step.goal}</span>
      </div>
      <PanelShell step={step} index={stepIndex} total={mod.steps.length} />
      <div className="disclaimer">Teaching model, not for clinical use · Dr. Swapnil Agrawal, BDS</div>
    </div>
  );
}

export default function App() {
  const screen = useApp((s) => s.screen);
  useEffect(() => exposeTestHooks(), []);
  return (
    <>
      {screen === 'home' && <Home />}
      {screen === 'procedure' && <Procedure />}
      {screen === 'report' && <Report />}
      <Toast />
    </>
  );
}
