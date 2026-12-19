import { useId } from "react";
import {
  Building2,
  CheckCircle2,
  Globe2,
  Image,
  Landmark,
  MapPin,
  Save,
  School,
} from "lucide-react";
import { SchoolMark, DEFAULT_SCHOOL_NAME } from "@/components/SchoolBrand";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ImageUploadField } from "@/components/ImageUploadField";

type Values = Record<string, string | number | undefined>;
type Field = { key: string; label: string; type?: string; placeholder?: string };
const locationFields: Field[] = [
  { key: "address", label: "Street address" },
  { key: "city", label: "City or town" },
  { key: "district", label: "District" },
  { key: "province", label: "Province or region" },
  { key: "country", label: "Country" },
  { key: "postalCode", label: "Postal code" },
  { key: "poBox", label: "P.O. box" },
  { key: "plotNumber", label: "Plot number" },
  { key: "latitude", label: "Latitude", type: "number" },
  { key: "longitude", label: "Longitude", type: "number" },
  { key: "mapUrl", label: "Map link", placeholder: "https://…" },
];
const contactFields: Field[] = [
  { key: "phone", label: "School phone", type: "tel" },
  { key: "email", label: "School email", type: "email" },
  { key: "website", label: "School website", placeholder: "https://…" },
  { key: "facebookUrl", label: "Facebook page", placeholder: "https://…" },
];
const organisationFields: Field[] = [
  { key: "headTeacher", label: "Head teacher" },
  { key: "deputyHead", label: "Deputy head" },
  { key: "establishedYear", label: "Year established", type: "number" },
  { key: "registrationNo", label: "School registration number" },
  { key: "tpin", label: "Tax identification number" },
  { key: "currency", label: "Currency code", placeholder: "e.g. ZMW" },
];

function SettingField({
  field,
  values,
  onChange,
}: {
  field: Field;
  values: Values;
  onChange: (key: string, value: string) => void;
}) {
  const id = useId();
  return (
    <div>
      <Label htmlFor={id}>{field.label}</Label>
      <Input
        id={id}
        type={field.type || "text"}
        step={field.type === "number" ? "any" : undefined}
        value={values[field.key] ?? ""}
        placeholder={field.placeholder || "Optional"}
        onChange={(event) => onChange(field.key, event.target.value)}
      />
    </div>
  );
}

export function SchoolSettingsWorkspace({
  values,
  onChange,
  onSave,
  canEdit,
  loaded,
  pending,
  dirty,
  mapSrc,
}: {
  values: Values;
  onChange: (key: string, value: string) => void;
  onSave: () => void;
  canEdit: boolean;
  loaded: boolean;
  pending: boolean;
  dirty: boolean;
  mapSrc: string | null;
}) {
  return (
    <div className="workspace-page settings-layout">
      <aside className="settings-navigation no-print">
        <div className="settings-school-preview">
          <SchoolMark src={String(values.logoUrl || "")} />
          <strong>{values.name || DEFAULT_SCHOOL_NAME}</strong>
          <span>School profile & preferences</span>
        </div>
        <nav aria-label="Settings sections">
          {[
            { id: "identity", label: "School identity", icon: School },
            { id: "location", label: "School location", icon: MapPin },
            { id: "contact", label: "Public contact details", icon: Globe2 },
            { id: "organisation", label: "Organisation & finance", icon: Landmark },
          ].map((item) => (
            <a key={item.id} href={"#settings-" + item.id}>
              <item.icon size={16} />
              {item.label}
            </a>
          ))}
        </nav>
        <p>
          Contact and location details appear on your public website. Leave a field blank to keep it
          hidden.
        </p>
      </aside>
      <form
        className="min-w-0 space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          if (canEdit && !pending && loaded) onSave();
        }}
      >
        <fieldset disabled={!canEdit || !loaded || pending} className="space-y-5">
          <Card id="settings-identity" className="settings-section">
            <CardContent className="p-6">
              <div className="settings-section-title">
                <span>
                  <School size={19} />
                </span>
                <div>
                  <h2>School identity</h2>
                  <p>The name and visual identity your community recognises.</p>
                </div>
              </div>
              <div className="settings-field-grid">
                <div>
                  <Label htmlFor="settings-school-name">
                    School name <span aria-hidden="true">*</span>
                  </Label>
                  <Input
                    id="settings-school-name"
                    required
                    value={values.name || ""}
                    onChange={(event) => onChange("name", event.target.value)}
                  />
                </div>
                <SettingField
                  field={{ key: "motto", label: "School motto" }}
                  values={values}
                  onChange={onChange}
                />
              </div>
              <div className="settings-field-grid mt-6">
                <div>
                  <p className="mb-2 text-xs font-semibold">School logo</p>
                  <ImageUploadField
                    value={String(values.logoUrl || "")}
                    onChange={(value) => onChange("logoUrl", value)}
                    placeholder="Upload your school logo"
                  />
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    Used across the website, workspace, printed documents and as the browser-tab
                    icon. A square image works best.
                  </p>
                </div>
                <div>
                  <p className="mb-2 text-xs font-semibold">Dashboard banner</p>
                  <ImageUploadField
                    value={String(values.bannerUrl || "")}
                    onChange={(value) => onChange("bannerUrl", value)}
                    placeholder="Upload a school photo"
                  />
                  <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                    A welcoming image on your school’s overview page, shown until you add posters
                    with “Edit dashboard”.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card id="settings-location" className="settings-section">
            <CardContent className="p-6">
              <div className="settings-section-title">
                <span>
                  <MapPin size={19} />
                </span>
                <div>
                  <h2>School location</h2>
                  <p>Help families find your school. All location fields are optional.</p>
                </div>
              </div>
              <div className="settings-field-grid">
                {locationFields.map((field) => (
                  <SettingField key={field.key} field={field} values={values} onChange={onChange} />
                ))}
              </div>
              {mapSrc && (
                <iframe
                  loading="lazy"
                  title="School location preview"
                  src={mapSrc}
                  className="mt-6 h-60 w-full rounded-xl border"
                />
              )}
            </CardContent>
          </Card>
          <Card id="settings-contact" className="settings-section">
            <CardContent className="p-6">
              <div className="settings-section-title">
                <span>
                  <Globe2 size={19} />
                </span>
                <div>
                  <h2>Public contact details</h2>
                  <p>Choose how families can reach your school.</p>
                </div>
              </div>
              <div className="settings-field-grid">
                {contactFields.map((field) => (
                  <SettingField key={field.key} field={field} values={values} onChange={onChange} />
                ))}
              </div>
            </CardContent>
          </Card>
          <Card id="settings-organisation" className="settings-section">
            <CardContent className="p-6">
              <div className="settings-section-title">
                <span>
                  <Building2 size={19} />
                </span>
                <div>
                  <h2>Organisation & finance</h2>
                  <p>School leadership, registration and financial preferences.</p>
                </div>
              </div>
              <div className="settings-field-grid">
                {organisationFields.map((field) => (
                  <SettingField key={field.key} field={field} values={values} onChange={onChange} />
                ))}
              </div>
              <div className="mt-6">
                <p className="mb-2 text-xs font-semibold">Head teacher’s signature</p>
                <ImageUploadField
                  value={String(values.headTeacherSignatureUrl || "")}
                  onChange={(value) => onChange("headTeacherSignatureUrl", value)}
                  placeholder="Upload a signature image"
                />
                <p className="mt-2 text-xs text-muted-foreground">
                  Included on report cards alongside the class teacher’s signature.
                </p>
              </div>
            </CardContent>
          </Card>
        </fieldset>
        {canEdit && (
          <div className="settings-savebar no-print">
            <span>
              <CheckCircle2 size={16} />
              {pending
                ? "Saving your changes…"
                : !loaded
                  ? "Loading school settings…"
                  : dirty
                    ? "You have unsaved changes"
                    : "Your school settings are up to date"}
            </span>
            <Button
              type="submit"
              disabled={!loaded || pending || !dirty || !String(values.name || "").trim()}
            >
              <Save size={16} />
              {pending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
