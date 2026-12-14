import type { Snapshot, SimActions } from '../../runtime/useSimulation';
import { MODEL } from '../../runtime/model';
import { ProcessOverview } from '../components/ProcessOverview';
import { TrendChart } from '../components/TrendChart';
import { NirSpectrum } from '../components/NirSpectrum';
import { SoftSensorCard } from '../components/SoftSensorCard';
import { KpiStrip } from '../components/KpiStrip';
import { KeyVariables } from '../components/KeyVariables';
import { FaultPanel } from '../components/FaultPanel';
import { AlarmList } from '../components/AlarmList';

export function Overview({ snap, act, reducedMotion }: { snap: Snapshot; act: SimActions; reducedMotion: boolean }) {
  return (
    <main className="overview">
      <div className="ov-left">
        <ProcessOverview snap={snap} reducedMotion={reducedMotion} />
        <KpiStrip snap={snap} />
        <div className="ov-charts">
          <TrendChart rows={snap.rows} lab={snap.lab} ciHalf={1.96 * MODEL.rmse_cv} now={snap.t} />
          <NirSpectrum spectrum={snap.spectrum} moistureIndex={snap.values.nirMoistureIndex} contaminantIndex={snap.values.nirContaminantIndex} />
        </div>
        <AlarmList alarms={snap.alarms} onAck={act.ack} />
      </div>
      <div className="ov-right">
        <SoftSensorCard snap={snap} />
        <KeyVariables snap={snap} />
        <FaultPanel faults={snap.faults} t={snap.t} screenLoad={snap.screenLoad} onFault={act.fault} onScreenChange={act.screenChange} onReset={act.resetAll} />
      </div>
    </main>
  );
}
