import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { PageHeader } from "@/components/PageHeader";
import { SchoolSettingsWorkspace } from "@/components/SchoolSettingsWorkspace";
import { ModuleVisibilityCard } from "@/components/ModuleVisibilityCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { ImageUploadField } from "@/components/ImageUploadField";
import { toast } from "sonner";
import { useAuth, hasPermission } from "@/lib/auth";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({ meta: [{ title: "Settings" }] }),
  component: Settings,
});

function Settings() {
  const qc = useQueryClient();
  const { permissions } = useAuth();
  const canEdit = hasPermission(permissions, "settings:edit");
  const { data } = useQuery({ queryKey: ["school"], queryFn: () => api.settings.get() });
  const [f, setF] = useState<any>({});
  useEffect(() => {
    if (data) setF(data);
  }, [data]);
  const save = useMutation({
    mutationFn: async () =>
      api.settings.update({
        name: f.name,
        motto: f.motto,
        address: f.address,
        phone: f.phone,
        email: f.email,
        website: f.website,
        facebookUrl: f.facebookUrl,
        currency: f.currency || "ZMW",
        logoUrl: f.logoUrl,
        bannerUrl: f.bannerUrl,
        city: f.city,
        province: f.province,
        country: f.country ?? "",
        postalCode: f.postalCode,
        poBox: f.poBox,
        district: f.district,
        plotNumber: f.plotNumber,
        latitude: f.latitude === "" ? undefined : Number(f.latitude) || undefined,
        longitude: f.longitude === "" ? undefined : Number(f.longitude) || undefined,
        mapUrl: f.mapUrl,
        establishedYear: f.establishedYear ? Number(f.establishedYear) : undefined,
        registrationNo: f.registrationNo,
        tpin: f.tpin,
        headTeacher: f.headTeacher,
        headTeacherSignatureUrl: f.headTeacherSignatureUrl,
        deputyHead: f.deputyHead,
      }),
    onSuccess: () => {
      toast.success("Saved");
      qc.invalidateQueries({ queryKey: ["school"] });
      qc.invalidateQueries({ queryKey: ["public-landing"] });
      qc.invalidateQueries({ queryKey: ["public-branding"] });
      qc.invalidateQueries({ queryKey: ["school-settings-print"] });
    },
    onError: (e: any) => toast.error(e.message),
  });
  const mapSrc =
    f.latitude && f.longitude
      ? `https://www.openstreetmap.org/export/embed.html?bbox=${Number(f.longitude) - 0.01}%2C${Number(f.latitude) - 0.01}%2C${Number(f.longitude) + 0.01}%2C${Number(f.latitude) + 0.01}&layer=mapnik&marker=${f.latitude}%2C${f.longitude}`
      : null;
  return (
    <>
      <PageHeader
        title="School settings"
        description="Your school’s identity, contact information and organisation preferences."
      />
      <SchoolSettingsWorkspace
        values={f}
        onChange={(key, value) => setF({ ...f, [key]: value })}
        onSave={() => save.mutate()}
        canEdit={canEdit}
        loaded={!!data}
        pending={save.isPending}
        dirty={!!data && JSON.stringify(f) !== JSON.stringify(data)}
        mapSrc={mapSrc}
      />
      <ModuleVisibilityCard canEdit={canEdit} />
    </>
  );
}
