package org.immregistries.iis.kernal;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetAddress;
import java.net.ServerSocket;

/**
 * A port for integration tests that need it before the server starts (DEFINED_PORT), and the host
 * to reach it on.
 * <p>
 * The port is probed on the loopback address, not the wildcard one: another process may listen on
 * 127.0.0.1 alone (IDE helpers do), and a wildcard probe would then hand out its port. Tomcat would
 * still bind the wildcard address, and requests to localhost would reach the other process.
 */
public final class TestPorts {

	/** Where tests reach the server: the address the port was probed on. */
	public static final String HOST = InetAddress.getLoopbackAddress().getHostAddress();

	private TestPorts() {
	}

	public static int freeLoopbackPort() {
		try (ServerSocket socket = new ServerSocket(0, 1, InetAddress.getLoopbackAddress())) {
			return socket.getLocalPort();
		} catch (IOException e) {
			throw new UncheckedIOException(e);
		}
	}
}
