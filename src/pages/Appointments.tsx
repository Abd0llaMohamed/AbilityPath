import { useAuth } from "../context/AuthContext";
import { ParentAppointments } from "./ParentAppointments";
import { DoctorAppointments } from "./DoctorAppointments";

export function Appointments() {
  const { user } = useAuth();
  const isDoctor = user?.isDoctor || user?.accountType === 'doctor' || user?.role === 'Medical Expert';

  if (isDoctor) {
    return <DoctorAppointments />;
  }

  return <ParentAppointments />;
}
