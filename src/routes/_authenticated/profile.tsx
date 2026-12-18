import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Briefcase,
  Calendar,
  GraduationCap,
  IdCard,
  KeyRound,
  Landmark,
  Mail,
  MapPin,
  Pencil,
  Phone,
  ShieldCheck,
  User,
  Users,
} from "lucide-react";
import { api, type MyProfile, type MyProfileUpdate } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { ProfileHeader, Section, Field } from "@/components/ProfileHeader";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "My profile" }] }),
  component: MyProfilePage,
});

const nice = (s?: string | null) => (s ? s.replace(/_/g, " ").toLowerCase() : "—");
const date = (s?: string | null) => (s ? new Date(s).toLocaleDateString() : "—");

function MyProfilePage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["my-profile"],
    queryFn: () => api.auth.profile(),
  });
  const [editing, setEditing] = useState(false);

  if (isLoading) return <div className="p-6 text-muted-foreground">Loading…</div>;
  if (error || !data)
    return <div className="p-6 text-destructive">Could not load your profile.</div>;

  const { account, staff, guardian, classes, children = [] } = data;
  const phone = staff?.phone ?? guardian?.phone ?? account.phone;
  const address = staff?.address ?? guardian?.address;

  return (
    <>
      <PageHeader
        title="My profile"
        description="Your account and the school record linked to it."
        actions={
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link to="/change-password">
                <KeyRound className="mr-1 h-4 w-4" /> Change password
              </Link>
            </Button>
            <Button onClick={() => setEditing(true)}>
              <Pencil className="mr-1 h-4 w-4" /> Edit contact details
            </Button>
          </div>
        }
      />
      <div className="workspace-page space-y-6 p-6">
        <ProfileHeader
          name={account.fullName || account.email}
          photoUrl={staff?.photoUrl ?? account.avatarUrl ?? undefined}
          subtitle={
            staff
              ? [staff.roleCategory && nice(staff.roleCategory), staff.staffNo]
                  .filter(Boolean)
                  .join(" · ") || "Staff member"
              : guardian
                ? (guardian.relationship ?? "Parent / guardian")
                : "School account"
          }
          badges={account.roles.map((r) => (
            <Badge key={r} variant="outline" className="capitalize">
              {nice(r)}
            </Badge>
          ))}
          meta={[
            { icon: Mail, label: "Email", value: account.email },
            { icon: Phone, label: "Phone", value: phone ?? "—" },
            { icon: MapPin, label: "Address", value: address ?? "—" },
            { icon: Calendar, label: "Account since", value: date(account.createdAt) },
          ]}
        />

        <Card>
          <CardContent className="space-y-6 pt-5 text-sm">
            <Section title="Account">
              <Field icon={User} label="Full name" value={account.fullName || "—"} />
              <Field icon={Mail} label="Email (sign-in)" value={account.email} />
              <Field icon={Phone} label="Phone" value={phone ?? "—"} />
              <Field
                icon={ShieldCheck}
                label="Roles"
                value={<span className="capitalize">{account.roles.map(nice).join(", ")}</span>}
              />
            </Section>

            {staff && (
              <>
                <Section title="Employment">
                  <Field icon={IdCard} label="Staff no." value={staff.staffNo ?? "—"} />
                  <Field
                    icon={Briefcase}
                    label="Position"
                    value={<span className="capitalize">{nice(staff.roleCategory)}</span>}
                  />
                  <Field
                    icon={Briefcase}
                    label="Employment type"
                    value={<span className="capitalize">{nice(staff.employmentType)}</span>}
                  />
                  <Field icon={Calendar} label="Date joined" value={date(staff.dateJoined)} />
                  {staff.contractEndDate && (
                    <Field icon={Calendar} label="Contract ends" value={date(staff.contractEndDate)} />
                  )}
                  <Field
                    icon={ShieldCheck}
                    label="Status"
                    value={<span className="capitalize">{nice(staff.status)}</span>}
                  />
                  <Field
                    icon={GraduationCap}
                    label="Qualifications"
                    value={staff.qualifications || "—"}
                  />
                  <Field
                    icon={GraduationCap}
                    label="Class teacher of"
                    value={classes.length ? classes.map((c) => c.name).join(", ") : "—"}
                  />
                </Section>
                <Section title="Personal">
                  <Field
                    icon={User}
                    label="Gender"
                    value={<span className="capitalize">{nice(staff.gender)}</span>}
                  />
                  <Field icon={Calendar} label="Date of birth" value={date(staff.dob)} />
                  <Field icon={MapPin} label="Address" value={staff.address ?? "—"} />
                  <Field icon={Users} label="Next of kin" value={staff.nextOfKin ?? "—"} />
                  <Field
                    icon={Landmark}
                    label="Bank"
                    value={
                      staff.bankName
                        ? `${staff.bankName}${staff.bankAccount ? ` · ${staff.bankAccount}` : ""}`
                        : "—"
                    }
                  />
                </Section>
              </>
            )}

            {guardian && (
              <Section title="Parent details">
                <Field icon={Users} label="Relationship" value={guardian.relationship ?? "—"} />
                <Field icon={Briefcase} label="Occupation" value={guardian.occupation ?? "—"} />
                <Field icon={MapPin} label="Address" value={guardian.address ?? "—"} />
              </Section>
            )}

            {guardian && (
              <Section title="My children">
                {children.length === 0 ? (
                  <p className="text-muted-foreground">No pupils are linked to your account yet.</p>
                ) : (
                  children.map((c) => (
                    <Field
                      key={c.id}
                      icon={GraduationCap}
                      label={c.className ?? "No class"}
                      value={`${c.fullName}${c.admissionNo ? ` (${c.admissionNo})` : ""}`}
                    />
                  ))
                )}
              </Section>
            )}

            <p className="text-xs text-muted-foreground">
              Name, email, role and employment details are managed by the school office. Contact
              an administrator if any of them are wrong.
            </p>
          </CardContent>
        </Card>
      </div>

      <EditDialog open={editing} onOpenChange={setEditing} profile={data} />
    </>
  );
}

function EditDialog({
  open,
  onOpenChange,
  profile,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  profile: MyProfile;
}) {
  const qc = useQueryClient();
  const { account, staff, guardian } = profile;
  const [form, setForm] = useState<MyProfileUpdate>({});

  useEffect(() => {
    if (!open) return;
    setForm({
      phone: staff?.phone ?? guardian?.phone ?? account.phone ?? "",
      address: staff?.address ?? guardian?.address ?? "",
      ...(staff ? { nextOfKin: staff.nextOfKin ?? "", photoUrl: staff.photoUrl ?? "" } : {}),
      ...(guardian ? { occupation: guardian.occupation ?? "" } : {}),
    });
  }, [open, account, staff, guardian]);

  const save = useMutation({
    mutationFn: () => api.auth.updateProfile(form),
    onSuccess: (updated) => {
      qc.setQueryData(["my-profile"], updated);
      toast.success("Profile updated");
      onOpenChange(false);
    },
    onError: (e: Error) => toast.error(e.message || "Could not save your profile"),
  });

  const set = (k: keyof MyProfileUpdate) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));
  const hasRecord = !!staff || !!guardian;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit contact details</DialogTitle>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="p-phone">Phone</Label>
            <Input id="p-phone" value={form.phone ?? ""} onChange={set("phone")} />
          </div>
          {hasRecord && (
            <div className="space-y-1.5">
              <Label htmlFor="p-address">Address</Label>
              <Input id="p-address" value={form.address ?? ""} onChange={set("address")} />
            </div>
          )}
          {staff && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="p-kin">Next of kin</Label>
                <Input id="p-kin" value={form.nextOfKin ?? ""} onChange={set("nextOfKin")} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-photo">Photo URL</Label>
                <Input
                  id="p-photo"
                  type="url"
                  placeholder="https://…"
                  value={form.photoUrl ?? ""}
                  onChange={set("photoUrl")}
                />
              </div>
            </>
          )}
          {guardian && (
            <div className="space-y-1.5">
              <Label htmlFor="p-occ">Occupation</Label>
              <Input id="p-occ" value={form.occupation ?? ""} onChange={set("occupation")} />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
