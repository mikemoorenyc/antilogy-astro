import { handleSchedule } from '@vercel/schedules';
import type { APIContext, APIRoute } from 'astro';
import { actions } from "astro:actions"
import { badResponse, goodResponse } from '../_lib';

export const prerender = false;


import { Resend } from 'resend';


const resend = new Resend(process.env.RESEND_API_KEY);

export const GET: APIRoute = async (context) => {
  const authHeader = context.request.headers.get("authorization");
  const cronSecret = import.meta.env.CRON_SECRET||process.env.CRON_SECRET;


  if (!authHeader || !cronSecret || authHeader !== `Bearer ${cronSecret}`) {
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
    const deleted = await deleteExpiredRecords(context);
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

async function deleteExpiredRecords(context:APIContext) {
  try {
    const { data, error } = await context.callAction(actions.media.getUploads, "antilogy/tempFiles/")


    if (error) {
      console.log(String(error));
      throw error;
    }
    await resend.emails.send({
        from: import.meta.env.SENDER_EMAIL||'Acme <onboarding@resend.dev>',
        to:(import.meta.env.SYSADMIN_EMAIL||"").split(","),
        subject: `Files to delete`,
        html: `${data.map(d=>d.public_id).join(", ")}`,
      });



    const deleted = await context.callAction(actions.media.deleteMedia, {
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
    await resend.emails.send({
        from: import.meta.env.SENDER_EMAIL||'Acme <onboarding@resend.dev>',
        to:(import.meta.env.SYSADMIN_EMAIL||"").split(","),
        subject: `Couldn't delete - record fnction`,
        html: `${String(error)}`,
      });

  }

}
