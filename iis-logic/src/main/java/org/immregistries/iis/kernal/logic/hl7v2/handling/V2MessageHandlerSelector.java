package org.immregistries.iis.kernal.logic.hl7v2.handling;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

/**
 * Picks the handler for an incoming HL7v2 message: {@link SchoolMessageHandler} for a school
 * message, {@link V2IncomingMessageHandler} for any other. The pop and SOAP endpoints submit
 * through it, so senders use the same endpoints for both.
 */
@Service
public class V2MessageHandlerSelector {

	@Autowired
	private V2IncomingMessageHandler v2IncomingMessageHandler;
	@Autowired
	private SchoolMessageHandler schoolMessageHandler;

	public V2IncomingMessageHandler handlerFor(String message) {
		if (schoolMessageHandler.isSchoolMessage(schoolMessageHandler.parseSource(message))) {
			return schoolMessageHandler;
		}
		return v2IncomingMessageHandler;
	}
}
