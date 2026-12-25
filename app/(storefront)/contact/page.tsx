"use client";

import { api } from "@/convex/_generated/api";
import { useSite } from "@/components/site-provider";
import { Button, Input, Textarea } from "@/components/ui";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "convex/react";
import { Clock, Mail, MapPin, MessageCircle, Phone, Send, Sparkles } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

const contactSchema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(80, "Name is too long"),
  email: z.string().trim().min(1, "Email is required").email("Enter a valid email address"),
  phone: z.string().trim().optional().refine((value) => !value || /^[6-9]\d{9}$/.test(value.replace(/\D/g, "").slice(-10)), "Enter a valid 10-digit mobile number or leave it blank"),
  subject: z.string().trim().max(120, "Subject is too long").optional(),
  message: z.string().trim().min(5, "Please tell us a little more").max(2000, "Message must be under 2000 characters"),
});

type ContactForm = z.infer<typeof contactSchema>;

export default function ContactPage() {
  const { config } = useSite();
  const submitMessage = useMutation(api.messages.submit);
  const [sent, setSent] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ContactForm>({
    resolver: zodResolver(contactSchema),
    mode: "onTouched",
    defaultValues: { name: "", email: "", phone: "", subject: "", message: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    try {
      await submitMessage({
        name: values.name.trim(),
        email: values.email.trim(),
        phone: values.phone?.trim() || undefined,
        subject: values.subject?.trim() || undefined,
        message: values.message.trim(),
      });
      setSent(true);
      reset();
      toast.success("Message sent! We’ll get back to you soon.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message.replace(/^\[CONVEX[^\]]*\]\s*/i, "") : "Could not send your message. Please try again.");
    }
  });

  const whatsapp = config?.whatsappNumber || config?.contactNumber || "";
  const whatsappDigits = whatsapp.replace(/\D/g, "");
  const whatsappHref = whatsappDigits ? `https://wa.me/${whatsappDigits.length === 10 ? `91${whatsappDigits}` : whatsappDigits}` : "";

  return (
    <div className="pb-16">
      <section className="relative overflow-hidden border-b border-border bg-card/40">
        <div className="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full bg-plum/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-16 bottom-0 h-64 w-64 rounded-full bg-sunshine/25 blur-3xl" />
        <div className="container-page relative py-10 sm:py-14">
          <nav className="flex items-center gap-1.5 text-xs font-semibold text-muted" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-fg">Home</Link>
            <span>/</span>
            <span className="text-fg">Contact</span>
          </nav>
          <p className="eyebrow mt-5 text-plum">We’d love to hear from you</p>
          <h1 className="mt-1.5 font-display text-5xl font-extrabold leading-[0.92] tracking-tight text-fg sm:text-6xl">Say hello.</h1>
          <p className="mt-3 max-w-xl text-sm text-muted sm:text-base">Questions about sizing, an order, bulk purchase or just want to share a happy picture? Drop us a line and our Madurai team will help.</p>
        </div>
      </section>

      <div className="container-page mt-8 grid gap-8 lg:grid-cols-[0.62fr_0.38fr]">
        <section className="rounded-[1.8rem] border border-border bg-card p-5 shadow-soft sm:p-8">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-plum/10 text-plum"><Send className="h-5 w-5" /></span>
            <div>
              <h2 className="font-display text-2xl font-extrabold text-fg">Send a message</h2>
              <p className="text-xs text-muted">We typically reply within one business day.</p>
            </div>
          </div>

          {sent ? (
            <div className="mt-6 rounded-2xl border border-emerald-600/30 bg-emerald-600/10 p-5">
              <div className="flex items-start gap-3">
                <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
                <div>
                  <h3 className="font-display text-xl font-extrabold text-fg">Thanks for reaching out!</h3>
                  <p className="mt-1 text-sm text-muted">Your message is in our inbox. We’ll reply to your email as soon as we can.</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button type="button" variant="plum" size="sm" onClick={() => setSent(false)}>Send another message</Button>
                    <Button asChild variant="outline" size="sm"><Link href="/shop">Continue shopping</Link></Button>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={onSubmit} noValidate className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="name" className="text-xs font-bold uppercase tracking-wider text-muted">Your name *</label>
                <Input id="name" {...register("name")} className="mt-1.5" placeholder="Your full name" autoComplete="name" />
                {errors.name ? <p className="mt-1 text-xs font-semibold text-crimson">{errors.name.message}</p> : null}
              </div>
              <div>
                <label htmlFor="email" className="text-xs font-bold uppercase tracking-wider text-muted">Email address *</label>
                <Input id="email" type="email" {...register("email")} className="mt-1.5" placeholder="you@example.com" autoComplete="email" />
                {errors.email ? <p className="mt-1 text-xs font-semibold text-crimson">{errors.email.message}</p> : null}
              </div>
              <div>
                <label htmlFor="phone" className="text-xs font-bold uppercase tracking-wider text-muted">Mobile number (optional)</label>
                <Input id="phone" {...register("phone")} className="mt-1.5" placeholder="10-digit mobile number" inputMode="numeric" maxLength={10} autoComplete="tel" />
                {errors.phone ? <p className="mt-1 text-xs font-semibold text-crimson">{errors.phone.message}</p> : null}
              </div>
              <div>
                <label htmlFor="subject" className="text-xs font-bold uppercase tracking-wider text-muted">Subject</label>
                <Input id="subject" {...register("subject")} className="mt-1.5" placeholder="Order help, sizing, bulk enquiry…" />
                {errors.subject ? <p className="mt-1 text-xs font-semibold text-crimson">{errors.subject.message}</p> : null}
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="message" className="text-xs font-bold uppercase tracking-wider text-muted">Message *</label>
                <Textarea id="message" {...register("message")} className="mt-1.5 min-h-32" placeholder="Tell us how we can help…" rows={5} />
                {errors.message ? <p className="mt-1 text-xs font-semibold text-crimson">{errors.message.message}</p> : null}
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" variant="plum" size="lg" loading={isSubmitting} disabled={isSubmitting}>
                  {isSubmitting ? "Sending…" : "Send message"} {!isSubmitting && <Send className="h-4 w-4" />}
                </Button>
              </div>
            </form>
          )}
        </section>

        <aside className="space-y-4">
          <div className="rounded-[1.8rem] border border-border bg-card p-5 shadow-sm sm:p-6">
            <h2 className="font-display text-2xl font-extrabold text-fg">Visit or call</h2>
            <div className="mt-4 space-y-4 text-sm">
              {config?.address ? (
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-plum/10 text-plum"><MapPin className="h-4 w-4" /></span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-muted">Store address</p>
                    <p className="mt-1 whitespace-pre-line font-semibold leading-relaxed text-fg">{config.address}</p>
                  </div>
                </div>
              ) : null}
              {config?.contactNumber ? (
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-plum/10 text-plum"><Phone className="h-4 w-4" /></span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-muted">Call / WhatsApp</p>
                    <a href={`tel:${config.contactNumber}`} className="mt-1 block font-semibold text-fg hover:text-plum">{config.contactNumber}</a>
                  </div>
                </div>
              ) : null}
              {config?.email ? (
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-plum/10 text-plum"><Mail className="h-4 w-4" /></span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider text-muted">Email</p>
                    <a href={`mailto:${config.email}`} className="mt-1 block break-all font-semibold text-fg hover:text-plum">{config.email}</a>
                  </div>
                </div>
              ) : null}
              <div className="flex items-start gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-plum/10 text-plum"><Clock className="h-4 w-4" /></span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-muted">Store hours</p>
                  <p className="mt-1 font-semibold text-fg">Mon – Sat · 10:00 AM – 8:30 PM</p>
                  <p className="text-xs text-muted">Sunday · 11:00 AM – 6:00 PM</p>
                </div>
              </div>
            </div>
            {whatsappHref ? (
              <Button asChild variant="sunshine" className="mt-5 w-full">
                <a href={whatsappHref} target="_blank" rel="noreferrer"><MessageCircle className="h-4 w-4" /> Chat on WhatsApp</a>
              </Button>
            ) : null}
          </div>
          <div className="rounded-[1.8rem] border border-dashed border-plum/35 bg-plum/5 p-5">
            <h2 className="font-display text-lg font-extrabold text-fg">Already ordered?</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">Track your parcel or find all your orders in seconds with your order number and phone number.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button asChild variant="outline" size="sm"><Link href="/track-order">Track order</Link></Button>
              <Button asChild variant="ghost" size="sm"><Link href="/account">My orders</Link></Button>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
