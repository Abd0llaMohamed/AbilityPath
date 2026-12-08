import { useAuth } from "../context/AuthContext";
import { ParentHealthRecords } from "./ParentHealthRecords";
import { DoctorHealthRecords } from "./DoctorHealthRecords";

export function HealthRecords() {
  const { user } = useAuth();
  const isDoctor = user?.isDoctor || user?.accountType === 'doctor' || user?.role === 'Medical Expert';

  if (isDoctor) {
    return <DoctorHealthRecords />;
  }

  return <ParentHealthRecords />;
}
