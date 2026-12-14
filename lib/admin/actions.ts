"use server";

import { revalidatePath } from "next/cache";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AdminActionState = { error: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function setLecturerApproval(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const lecturerId = String(formData.get("lecturerId") ?? "");
  const approved = String(formData.get("approved") ?? "") === "true";

  if (!UUID.test(lecturerId)) {
    return { error: "That lecturer request is not valid." };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sign in again to continue." };

  const { data } = await supabase
    .from("profiles")
    .select("role, approved")
    .eq("id", user.id)
    .maybeSingle();
  const profile = data as { role: string; approved: boolean } | null;

  if (profile?.role !== "admin" || !profile.approved) {
    return { error: "Only the departmental head can change lecturer access." };
  }

  const { error } = await supabase.rpc("set_lecturer_approval", {
    p_lecturer: lecturerId,
    p_approved: approved,
  });

  if (error) {
    if (error.message.includes("lecturer_not_found")) {
      return { error: "That lecturer account no longer exists." };
    }
    if (error.message.includes("not_allowed")) {
      return { error: "Only the departmental head can change lecturer access." };
    }
    console.error("Lecturer approval failed", {
      code: error.code,
      message: error.message,
    });
    return { error: "Could not update lecturer access. Try again." };
  }

  revalidatePath("/dashboard");
  revalidatePath("/admin/lecturers");
  return { error: null };
}

const requireAdminUser = async () => {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, profile: null };

  const { data } = await supabase
    .from("profiles")
    .select("role, approved")
    .eq("id", user.id)
    .maybeSingle();
  const profile = data as { role: string; approved: boolean } | null;
  return { supabase, user, profile };
};

/**
 * Approve a student's request for a new phone by revoking their current
 * device. The student can then register again at /bind.
 */
export async function approveDeviceRebind(
  _prev: AdminActionState,
  formData: FormData,
): Promise<AdminActionState> {
  const studentId = String(formData.get("studentId") ?? "");
  if (!UUID.test(studentId)) {
    return { error: "That request is not valid." };
  }

  const { supabase, user, profile } = await requireAdminUser();
  if (!user) return { error: "Sign in again to continue." };
  if (profile?.role !== "admin" || !profile.approved) {
    return { error: "Only the departmental head can reset phones." };
  }

  const { error } = await supabase.rpc("revoke_student_device", {
    p_student: studentId,
  });

  if (error) {
    if (error.message.includes("not_allowed")) {
      return { error: "Only the departmental head can reset phones." };
    }
    console.error("Device rebind approval failed", {
      code: error.code,
      message: error.message,
    });
    return { error: "Could not reset the phone. Try again." };
  }

  revalidatePath("/admin/lecturers");
  revalidatePath("/courses");
  revalidatePath("/bind");
  return { error: null };
}
