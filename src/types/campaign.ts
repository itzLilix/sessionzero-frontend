import { SessionAvailability } from "./session";
import type { ISystem } from "./userCard";

// Campaigns cannot be joined by application, unlike sessions.
export const CampaignAvailability = {
	Open: SessionAvailability.Open,
	Private: SessionAvailability.Private,
} as const;

export type CampaignAvailability =
	(typeof CampaignAvailability)[keyof typeof CampaignAvailability];

export interface ICampaign {
	id: string;
	title: string;
	description?: string;
	system?: ISystem;
	availability: CampaignAvailability;
	masterId: string;
	status: CampaignStatus;
	createdAt: string;
	updatedAt: string;
	sessionCount: number;
	sessions: CampaignSessionTie[];
}

export const CampaignStatus = {
	Active: "active",
	Paused: "paused",
	Completed: "completed",
	Cancelled: "cancelled",
} as const;

export type CampaignStatus =
	(typeof CampaignStatus)[keyof typeof CampaignStatus];

export type CampaignSessionTie = {
	sessionId: string;
	orderIndex: number;
	cachedTitle: string;
	cachedScheduledAt?: string;
	briefDescription: string;
};
