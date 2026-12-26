import {
  LEGAL_PAGE_KEYS,
  LEGAL_PAGE_META,
  hasAnyContactInfo,
  hasAnyRegistrationInfo,
} from "@shared/storefront/storePublicSettings";
import { useStorePublicSettings } from "@/storefront/StorePublicSettingsContext";
import { phoneHref } from "@/storefront/sectionData";

export function StoreLegalLinks({
  className = "",
  linkClassName = "",
}: {
  className?: string;
  linkClassName?: string;
}) {
  return (
    <div className={`flex flex-wrap items-center gap-x-4 gap-y-1 ${className}`}>
      {LEGAL_PAGE_KEYS.map(key => (
        <a
          key={key}
          href={LEGAL_PAGE_META[key].path}
          className={`inline-flex min-h-11 items-center ${linkClassName}`}
        >
          {LEGAL_PAGE_META[key].label}
        </a>
      ))}
    </div>
  );
}

export function StoreContactDetails({
  heading = false,
  className = "",
  labelClassName = "",
  valueClassName = "",
}: {
  heading?: boolean;
  className?: string;
  labelClassName?: string;
  valueClassName?: string;
}) {
  const payload = useStorePublicSettings();
  const c = payload.contact;
  if (!hasAnyContactInfo(c) && !hasAnyRegistrationInfo(c)) return null;
  const rowClass = "flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-[12px]";
  const linkClass = "inline-flex min-h-11 items-center underline-offset-2 hover:underline";
  return (
    <div className={className}>
      {heading ? (
        <h2 className="mb-3 text-base font-extrabold text-[var(--sf-color-text,var(--ink))]">
          معلومات الاتصال
        </h2>
      ) : null}
      <dl className="space-y-1">
        {c.phone ? (
          <div className={rowClass}>
            <dt className={`font-bold ${labelClassName}`}>الهاتف:</dt>
            <dd className={valueClassName}>
              <a href={phoneHref(c.phone)} dir="ltr" className={linkClass}>
                {c.phone}
              </a>
            </dd>
          </div>
        ) : null}
        {c.email ? (
          <div className={rowClass}>
            <dt className={`font-bold ${labelClassName}`}>البريد:</dt>
            <dd className={valueClassName}>
              <a
                href={`mailto:${encodeURIComponent(c.email)}`}
                dir="ltr"
                className={linkClass}
              >
                {c.email}
              </a>
            </dd>
          </div>
        ) : null}
        {c.address ? (
          <div className={rowClass}>
            <dt className={`font-bold ${labelClassName}`}>العنوان:</dt>
            <dd className={valueClassName}>{c.address}</dd>
          </div>
        ) : null}
        {c.rc ? (
          <div className={rowClass}>
            <dt className={`font-bold ${labelClassName}`}>
              السجل التجاري (RC):
            </dt>
            <dd className={valueClassName}>{c.rc}</dd>
          </div>
        ) : null}
        {c.nif ? (
          <div className={rowClass}>
            <dt className={`font-bold ${labelClassName}`}>
              التعريف الجبائي (NIF):
            </dt>
            <dd className={valueClassName}>{c.nif}</dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}
