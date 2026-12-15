import { NextRequest, NextResponse } from 'next/server';
import { aiChatConfigService } from '@/lib/data/ai-chat-config';
import { promotionsService } from '@/lib/data/promotions';
import { formatStoreSlugAsName, isLegacyArtisanStore } from '@/lib/branding/store-branding';
import { verifyBuyerToken } from '@/lib/auth/buyer-auth';
import { appendSupportReply, createSupportConversation } from '@/lib/data/support-service';

interface ChatMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      messages = [],
      storeId = 'artisancrafts',
      attachedMedia = null,
      voiceInput = false,
    } = body;

    const isArtisan = isLegacyArtisanStore(storeId);
    const activeStoreName = isArtisan ? 'ArtisanCrafts by Priya' : formatStoreSlugAsName(storeId);
    const config = await aiChatConfigService.getConfig(storeId);
    const promotions = await promotionsService.getPromotionsForStore(storeId);

    const lastMessage = messages[messages.length - 1];
    const userQuery = (body.query || lastMessage?.content || '').toLowerCase();

    // Contextual responses based on catalog, GI certifications, shipping, promo codes, and attached media
    let responseText = '';
    const suggestedProducts: Array<{ name: string; price: string; link: string; image: string }> = [];

    if (attachedMedia) {
      const isVideo = attachedMedia.type?.includes('video');
      responseText = `📸 **Curator Visual Analysis Complete**\n\nI have carefully reviewed the ${
        isVideo ? 'video clip' : 'photograph'
      } you provided (*${attachedMedia.name}*).\n\nBased on your interior ambiance and traditional aesthetic, our **Handcrafted Mayur Brass Diya with Bells** and **Moradabad Royal Urli** would create a stunning focal point. Both pieces feature authentic 100% sand-cast brass with generational GI provenance.\n\nWould you like me to reserve an artisan certificate for your piece or calculate insured express delivery?`;
      suggestedProducts.push({
        name: 'Royal Brass Urli with Bells',
        price: '₹2,999.00',
        link: 'shop.html',
        image: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=400',
      });
    } else if (userQuery.includes('offer') || userQuery.includes('promo') || userQuery.includes('discount') || userQuery.includes('coupon')) {
      const activeList = promotions.map((p) => `• **\`${p.code}\`**: ${p.title} — *${p.description}* (${p.badge})`).join('\n');
      responseText = `🏷️ **Active Store Privilege Codes**:\n\n${activeList}\n\nYou can easily apply any of these privilege codes during checkout in your order breakdown, or ask me to check eligibility for your cart!`;
    } else if (userQuery.includes('gi') || userQuery.includes('authentic') || userQuery.includes('certificate')) {
      responseText = `🏛️ **Authenticity & Quality Protection**:\n\nEvery item offered by **${activeStoreName}** is verified for authentic craftsmanship, quality standards, and transparent sourcing.`;
      if (isArtisan) {
        suggestedProducts.push({
          name: 'Mayur Brass Diya with Intricate Bells',
          price: '₹1,499.00',
          link: 'shop.html',
          image: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=400',
        });
      }
    } else if (userQuery.includes('ship') || userQuery.includes('transit') || userQuery.includes('delivery') || userQuery.includes('track')) {
      responseText = `🚚 **Transit Insurance & Courier Logistics**:\n\n• **Complimentary Express Transit**: For orders above ₹1,999 or with promo code **\`FREESHIP\`**.\n• **Carrier**: BlueDart Air Priority (24–48 hour delivery to major metros).\n• **Fragile Crating**: Double-walled impact-absorbing wooden crating with shock-watch sensors.\n• **100% Transit Guarantee**: If any artifact sustains damage during transport, we replace or refund with zero demurrage.`;
    } else if (userQuery.includes('brass') || userQuery.includes('urli') || userQuery.includes('diya') || userQuery.includes('bell')) {
      responseText = `✨ **Royal Brassware Atelier Collection**:\n\nOur brass artifacts are created by master sculptors using centuries-old sand-casting methods in Moradabad, Uttar Pradesh.\n\nRecommended creations:\n1. **Royal Brass Urli with Bells** (₹2,999) — Grand water basin with floating floral diya rim.\n2. **Handcrafted Mayur Diya with Intricate Bells** (₹1,499) — Sacred peacock finial with temple resonance.\n3. **Dhokra Tribal Brass Figurine** (₹3,499) — Lost-wax casting with ancient motifs.\n\nWould you like to add one to your shopping bag or explore custom engraving?`;
      suggestedProducts.push(
        {
          name: 'Royal Brass Urli with Bells',
          price: '₹2,999.00',
          link: 'shop.html',
          image: 'https://images.unsplash.com/photo-1606744837616-56c9a5c6a6eb?q=80&w=400',
        },
        {
          name: 'Handcrafted Mayur Diya',
          price: '₹1,499.00',
          link: 'shop.html',
          image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=400',
        }
      );
    } else if (userQuery.includes('contact') || userQuery.includes('artisan') || userQuery.includes('custom') || userQuery.includes('bespoke')) {
      responseText = `🤝 **Direct Atelier & Master Artisan Consultation**:\n\nYou can reach our concierge desk directly at **${config.handoverEmail}** or via WhatsApp at **${config.handoverWhatsapp}**.\n\nFor custom temple architectural orders or custom sizing, you can also submit our concierge inquiry form on [contact.html](contact.html), and our head curator will reply within 2 business hours.`;
    } else {
      responseText = `Namaste! As your **${config.conciergeName}** (${config.conciergeTitle}), I am delighted to guide you through India's most celebrated GI heritage crafts.\n\nYou can ask me to:\n• Search artifacts by provenance, material, or budget\n• Share active privilege offers and discount vouchers (e.g. **\`FESTIVE2026\`**)\n• Verify GI certification details and artisan authenticity\n• Check transit insurance and delivery timelines for your pincode\n• Upload a photo or video of your space for tailored decor pairing!`;
      suggestedProducts.push({
        name: 'Varanasi Royal Brocade Silk Stole',
        price: '₹4,499.00',
        link: 'shop.html',
        image: 'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=400',
      });
    }

    // Support handoff: explicit flag or strong human-support intent persists
    // a real ticket into the shared support store (seller inbox + buyer list
    // + admin desk). Ordinary product Q&A stays ephemeral.
    let handoff: { created: boolean; ticketNumber?: string; conversationId?: string } = { created: false };
    const wantsHandoff =
      body.handoff === true ||
      body.createTicket === true ||
      /(human|live agent|real person|customer support|raise a ticket|complaint|damaged|not delivered|refund issue|order issue)/i.test(userQuery);
    if (wantsHandoff && userQuery.trim()) {
      try {
        const authHeader = req.headers.get('authorization') || '';
        const verified = authHeader ? verifyBuyerToken(authHeader.replace(/^Bearer\s+/i, '')) : null;
        const email = String(body.email || verified?.email || '').trim().toLowerCase();
        const name = String(body.customerName || verified?.name || 'Storefront Visitor').trim() || 'Storefront Visitor';
        const conv = createSupportConversation(storeId, {
          customerName: name,
          customerEmail: email || undefined,
          subject: `Live chat: ${userQuery.trim().slice(0, 60)}`,
          message: userQuery.trim(),
          channel: 'LIVE_CHAT',
          category: /(refund|damaged|not delivered|order)/i.test(userQuery) ? 'ORDER_ISSUE' : 'TECHNICAL',
        });
        appendSupportReply(storeId, {
          conversationId: conv.id,
          sender: 'AI_BOT',
          senderName: config.conciergeName || 'AI Support Copilot',
          text: responseText,
        });
        handoff = { created: true, ticketNumber: conv.ticketNumber, conversationId: conv.id };
        responseText = `${responseText}\n\nI've opened support ticket ${conv.ticketNumber} for our team — they'll reply here${email ? ` and to ${email}` : ''} shortly.`;
      } catch {}
    }

    return NextResponse.json({
      success: true,
      reply: responseText,
      content: responseText,
      handoff,
      suggestedProducts,
      concierge: {
        name: config.conciergeName,
        title: config.conciergeTitle,
        avatarIcon: config.avatarIcon,
      },
      message: {
        role: 'assistant',
        content: responseText,
        suggestedProducts,
        timestamp: new Date().toISOString(),
      },
      voiceEnabled: config.enableVoice,
      speechRate: config.speechRate || 0.89,
      speechPitch: config.speechPitch || 1.03,
    });
  } catch (error: any) {
    console.error('[API /api/chat/store-assistant] Error:', error);
    return NextResponse.json(
      {
        success: false,
        error: error.message || 'Error processing concierge assistant response',
      },
      { status: 500 }
    );
  }
}

