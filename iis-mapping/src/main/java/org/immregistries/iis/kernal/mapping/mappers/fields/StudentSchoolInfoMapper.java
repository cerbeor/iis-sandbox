package org.immregistries.iis.kernal.mapping.mappers.fields;

import org.hl7.fhir.instance.model.api.IBaseExtension;
import org.immregistries.iis.kernal.model.StudentSchoolInfo;

/**
 * Maps a student's {@link StudentSchoolInfo} to and from one Patient extension holding a
 * sub-extension per value:
 * <pre>
 * {"url": "studentSchoolInfo", "extension": [
 *   {"url": "school", "valueReference": {"reference": "Organization/123"}},
 *   {"url": "schoolYear", "valueString": "2026-2027"},
 *   {"url": "enrollmentPeriod", "valuePeriod": {"start": "2026-08-25", "end": "2027-06-11"}}]}
 * </pre>
 * The urls are bare names, like the other IIS-specific Patient extensions (registryStatus,
 * publicity, protection).
 * <p>
 * Not an {@link IFieldMapper}: MapperRegistry picks field mappers by FHIR class, so a field mapper
 * for Extension would be handed every extension mapped through MappingService. The Patient mappers
 * call this one directly.
 *
 * @param <Extension> FHIR version specific Extension type
 */
public abstract class StudentSchoolInfoMapper<Extension extends IBaseExtension<?, ?>> {

	public static final String STUDENT_SCHOOL_INFO_EXTENSION = "studentSchoolInfo";
	public static final String SCHOOL_EXTENSION = "school";
	public static final String SCHOOL_YEAR_EXTENSION = "schoolYear";
	public static final String ENROLLMENT_PERIOD_EXTENSION = "enrollmentPeriod";

	/**
	 * @return the studentSchoolInfo extension, or null when there is nothing to store
	 */
	public abstract Extension fhirObject(StudentSchoolInfo schoolInfo);

	/**
	 * @param extension the studentSchoolInfo extension, possibly null
	 * @return the school information, or null when the extension is missing
	 */
	public abstract StudentSchoolInfo localObject(Extension extension);
}
