"use client";

import { useEffect, useState } from "react";
import { useT } from "@/components/i18n/locale-provider";
import { readDeviceBackup } from "@/lib/device/browser";
import { waitingForAccount } from "@/lib/device/phone-access";
import { Alert } from "@/src/components/ui/alert";
import { Card } from "@/src/components/ui/card";
import { usePhoneSession } from "./phone-session";
import { ATTENDANCE_SYNC_EVENT } from "@/lib/sync/trigger";

export function PhoneTools({ userId, centerId }: { userId: string; centerId: string }) {
  const session = usePhoneSession();
  const t = useT();
  const [waiting, setWaiting] = useState<number | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const aligned = session !== null && session.userId === userId && session.centerId === centerId;

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      if (!aligned || !session) return;
      const result = await waitingForAccount({
        factory: indexedDB,
        readRaw: readDeviceBackup,
        account: { userId, centerId },
      });
      if (cancelled) return;
      if (!result.ok) {
        setWaiting(null);
        setProblem(result.message);
        return;
      }
      setWaiting(result.count);
      setProblem(null);
    };
    void refresh();
    const onRefresh = () => {
      void refresh();
    };
    window.addEventListener(ATTENDANCE_SYNC_EVENT, onRefresh);
    return () => {
      cancelled = true;
      window.removeEventListener(ATTENDANCE_SYNC_EVENT, onRefresh);
    };
  }, [aligned, centerId, session, userId]);

  const waitingLine =
    waiting === null
      ? t("device.waitingChecking")
      : waiting === 0
        ? t("device.attendanceWaitingZero")
        : t("device.attendanceWaiting", { count: waiting });

  return (
    <div className="flex flex-col gap-6">
      <Card id="offline-sync" data-nav-target="">
        <h2 className="text-xl font-semibold">{t("device.statusHeading")}</h2>
        <p className="text-lg leading-7">{waitingLine}</p>
        <p className="text-lg leading-7">{t("device.countClarify")}</p>
        {problem ? (
          <Alert variant="error" title={t("device.statusHeading")}>
            {problem}
          </Alert>
        ) : null}
      </Card>
      <Card>
        <h2 className="text-xl font-semibold">{t("device.offlineHeading")}</h2>
        <p className="text-lg leading-7">{t("device.offlineBody")}</p>
      </Card>
      <Card id="device-session">
        <h2 className="text-xl font-semibold">{t("device.sessionHeading")}</h2>
        <p className="text-lg leading-7">{t("device.sessionBody")}</p>
      </Card>
    </div>
  );
}