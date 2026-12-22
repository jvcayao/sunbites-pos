export interface KioskStudent {
  name: string;
  initials: string;
  grade_level: string;
  student_type: "subscription" | "non_subscription";
  balance: string;
}
