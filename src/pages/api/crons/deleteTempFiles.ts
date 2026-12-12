import { handleSchedule } from '@vercel/schedules';
import type { APIRoute } from 'astro';
import { actions } from "astro:actions"
import { badResponse, goodResponse } from '../_lib';

import { Resend } from 'resend';




export const GET: APIRoute = async ({ request }) => {
  const authHeader = request.headers.get("authorization");
  const cronSecret = import.meta.env.CRON_SECRET;
  const resend = new Resend(import.meta.env.RESEND_API_KEY);

  if (!authHeader || !cronSecret || authHeader !== cronSecret) {
    await resend.emails.send({
        from: import.meta.env.SENDER_EMAIL||'Acme <onboarding@resend.dev>',
        to:(import.meta.env.SYSADMIN_EMAIL||"").split(","),
        subject: `Cron failure`,
        html: `AuthHeader: ${authHeader}<br/>Cron Secret:${cronSecret}`,
      });
    return new Response('Unauthorized', {
      status: 401,
    });
  }
  try {
    const deleted = await deleteExpiredRecords();
    return goodResponse({})
  } catch (error) {
    console.log(String(error))
    await resend.emails.send({
        from: import.meta.env.SENDER_EMAIL||'Acme <onboarding@resend.dev>',
        to:(import.meta.env.SYSADMIN_EMAIL||"").split(","),
        subject: `Cron failure to delete`,
        html: String(error),
      });
    return badResponse("Couldn't delete", 500)

  }
}

async function deleteExpiredRecords() {
  try {
    const { data, error } = await Astro.callAction(actions.media.getUploads, "antilogy/tempFiles/")
    const resend = new Resend(import.meta.env.RESEND_API_KEY);

    if (error) {
      console.log(String(error));
      throw error;
    }
    await resend.emails.send({
        from: import.meta.env.SENDER_EMAIL||'Acme <onboarding@resend.dev>',
        to:(import.meta.env.SYSADMIN_EMAIL||"").split(","),
        subject: `Items to delete`,
        html: `${data.map(i=>i.public_id).join(", ")}`,
      });



    const deleted = await Astro.callAction(actions.media.deleteMedia, {
      items: data.map(d => d.public_id),
      publicUser:true
    })
    if (deleted.error) {
      console.log(String(error))
      throw error
    }
    return `Deleted: ${data.map(d=>d.public_id).join(", ")}`
  } catch (error) {
    console.log(String(error))

  }

}
