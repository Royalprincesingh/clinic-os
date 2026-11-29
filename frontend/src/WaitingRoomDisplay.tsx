import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function WaitingRoomDisplay() {
  return (
    <div className="min-h-screen bg-slate-900 text-white p-8 flex flex-col items-center justify-center space-y-4">
      <h1 className="text-3xl font-bold tracking-tight">Clinic OS OPD Live Queue Display</h1>
      <p className="text-slate-400">Public waiting room display monitor</p>
    </div>
  );
}
